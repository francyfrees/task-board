import { randomBytes } from "node:crypto";

import { Role } from "@prisma/client";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

import {
  requireMembership,
  workspaceNameSchema,
  workspaceSlugSchema,
} from "@/server/auth/workspace-access";
import { protectedProcedure, router } from "@/server/trpc";
import { projectKeySchema } from "@/server/routers/projects";

const roleSchema = z.nativeEnum(Role);
const inviteRoleSchema = z.enum(["ADMIN", "MEMBER", "VIEWER"]);

export const workspacesRouter = router({
  create: protectedProcedure
    .input(
      z.object({
        name: workspaceNameSchema,
        slug: workspaceSlugSchema,
      }),
    )
    .mutation(async ({ ctx, input }) => {
      try {
        const workspace = await ctx.prisma.workspace.create({
          data: {
            name: input.name,
            slug: input.slug,
            memberships: {
              create: {
                userId: ctx.user.id,
                role: Role.OWNER,
              },
            },
          },
          select: { id: true, name: true, slug: true, avatarUrl: true },
        });

        return { workspace };
      } catch (error) {
        if (
          typeof error === "object" &&
          error !== null &&
          "code" in error &&
          error.code === "P2002"
        ) {
          throw new TRPCError({
            code: "CONFLICT",
            message: "Workspace slug is already taken",
          });
        }

        throw error;
      }
    }),

  list: protectedProcedure.query(async ({ ctx }) => {
    const memberships = await ctx.prisma.membership.findMany({
      where: { userId: ctx.user.id },
      orderBy: { joinedAt: "asc" },
      select: {
        role: true,
        joinedAt: true,
        workspace: {
          select: { id: true, name: true, slug: true, avatarUrl: true },
        },
      },
    });

    return { memberships };
  }),

  get: protectedProcedure
    .input(z.object({ slug: workspaceSlugSchema }))
    .query(async ({ ctx, input }) => {
      const { workspace, membership } = await requireMembership(
        ctx.prisma,
        ctx.user.id,
        input.slug,
      );

      return { workspace, membership };
    }),

  update: protectedProcedure
    .input(
      z.object({
        slug: workspaceSlugSchema,
        name: workspaceNameSchema.optional(),
        avatarUrl: z.string().url().max(500).nullable().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { workspace } = await requireMembership(
        ctx.prisma,
        ctx.user.id,
        input.slug,
        Role.ADMIN,
      );

      const updatedWorkspace = await ctx.prisma.workspace.update({
        where: { id: workspace.id },
        data: {
          name: input.name,
          avatarUrl: input.avatarUrl,
        },
        select: { id: true, name: true, slug: true, avatarUrl: true },
      });

      return { workspace: updatedWorkspace };
    }),

  members: protectedProcedure
    .input(z.object({ slug: workspaceSlugSchema }))
    .query(async ({ ctx, input }) => {
      const { workspace } = await requireMembership(ctx.prisma, ctx.user.id, input.slug);

      const members = await ctx.prisma.membership.findMany({
        where: { workspaceId: workspace.id },
        orderBy: [{ role: "asc" }, { joinedAt: "asc" }],
        select: {
          id: true,
          role: true,
          joinedAt: true,
          user: {
            select: { id: true, email: true, name: true, avatarUrl: true },
          },
        },
      });

      return { members };
    }),
});

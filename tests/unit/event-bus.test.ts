import { describe, expect, it } from "vitest";

import { realtimeEventBus } from "@/server/realtime/event-bus";

type Subscriber = {
  id: string;
  user: { id: string; email: string; name: string | null; avatarUrl: string | null };
};

// 事件总线是纯内存 pub/sub：行为全部可以同步验证。
// 每个用例用随机 workspaceId，避免单例在用例之间串状态。
function makeSubscriber(id: string, userId: string) {
  const received: unknown[] = [];
  return {
    received,
    handle: {
      id,
      user: { id: userId, email: `${userId}@test.local`, name: null, avatarUrl: null },
      send: (event: unknown) => received.push(event),
    },
  };
}

function randomWorkspaceId(): string {
  return crypto.randomUUID();
}

describe("realtimeEventBus", () => {
  it("publish 只投递给同一工作区的订阅者", () => {
    const workspaceA = randomWorkspaceId();
    const workspaceB = randomWorkspaceId();
    const a = makeSubscriber("a-1", "user-a");
    const b = makeSubscriber("b-1", "user-b");

    const offA = realtimeEventBus.subscribe(workspaceA, a.handle);
    realtimeEventBus.subscribe(workspaceB, b.handle);

    realtimeEventBus.publish(workspaceA, {
      type: "task.created",
      workspaceId: workspaceA,
      actor: a.handle.user,
      task: {
        id: "t1",
        number: 1,
        title: "hello",
        status: "BACKLOG",
        priority: "NONE",
        order: 1000,
        version: 1,
        projectKey: "ENG",
      },
      at: new Date().toISOString(),
    });

    const aTypes = a.received.map((event) => (event as { type: string }).type);
    const bTypes = b.received.map((event) => (event as { type: string }).type);

    expect(aTypes).toContain("task.created");
    expect(bTypes).not.toContain("task.created");
    offA();
  });
});

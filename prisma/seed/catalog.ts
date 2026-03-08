import { Role, TaskStatus } from "@prisma/client";

export const RNG_SEED = 20261024;
export const DEMO_PASSWORD = "Demo@2026";
export const DEMO_EMAIL = "demo@xingyun.dev";

export type UserSeed = {
  key: string;
  name: string;
  email: string;
  createdDaysAgo: number;
};

export const USERS: UserSeed[] = [
  { key: "demo", name: "强明亮", email: DEMO_EMAIL, createdDaysAgo: 220 },
  { key: "linzhiyuan", name: "林知远", email: "linzhiyuan@xingyun.dev", createdDaysAgo: 210 },
  { key: "chensiyu", name: "陈思雨", email: "chensiyu@xingyun.dev", createdDaysAgo: 205 },
  { key: "zhouyu", name: "周屿", email: "zhouyu@xingyun.dev", createdDaysAgo: 180 },
  { key: "suwan", name: "苏晚", email: "suwan@xingyun.dev", createdDaysAgo: 160 },
  { key: "zhaoyifan", name: "赵一帆", email: "zhaoyifan@xingyun.dev", createdDaysAgo: 140 },
  { key: "tangke", name: "唐可", email: "tangke@xingyun.dev", createdDaysAgo: 100 },
  { key: "hejia", name: "何嘉", email: "hejia@xingyun.dev", createdDaysAgo: 130 },
  { key: "guqing", name: "顾清", email: "guqing@orbitstudio.dev", createdDaysAgo: 130 },
  { key: "xutang", name: "许棠", email: "xutang@orbitstudio.dev", createdDaysAgo: 110 },
];

export type WorkspaceSeed = {
  slug: string;
  name: string;
  createdDaysAgo: number;
};

export const WORKSPACES: WorkspaceSeed[] = [
  { slug: "xingyun-tech", name: "星云科技", createdDaysAgo: 210 },
  { slug: "orbit-studio", name: "轨道设计工作室", createdDaysAgo: 120 },
];

export type MembershipSeed = {
  userKey: string;
  workspaceSlug: string;
  role: Role;
  joinedDaysAgo: number;
};

export const MEMBERSHIPS: MembershipSeed[] = [
  { userKey: "demo", workspaceSlug: "xingyun-tech", role: Role.OWNER, joinedDaysAgo: 200 },
  { userKey: "linzhiyuan", workspaceSlug: "xingyun-tech", role: Role.ADMIN, joinedDaysAgo: 196 },
  { userKey: "chensiyu", workspaceSlug: "xingyun-tech", role: Role.MEMBER, joinedDaysAgo: 190 },
  { userKey: "zhouyu", workspaceSlug: "xingyun-tech", role: Role.MEMBER, joinedDaysAgo: 150 },
  { userKey: "suwan", workspaceSlug: "xingyun-tech", role: Role.MEMBER, joinedDaysAgo: 120 },
  { userKey: "zhaoyifan", workspaceSlug: "xingyun-tech", role: Role.MEMBER, joinedDaysAgo: 100 },
  { userKey: "hejia", workspaceSlug: "xingyun-tech", role: Role.MEMBER, joinedDaysAgo: 85 },
  { userKey: "tangke", workspaceSlug: "xingyun-tech", role: Role.VIEWER, joinedDaysAgo: 70 },
  { userKey: "guqing", workspaceSlug: "orbit-studio", role: Role.OWNER, joinedDaysAgo: 110 },
  { userKey: "xutang", workspaceSlug: "orbit-studio", role: Role.MEMBER, joinedDaysAgo: 90 },
  { userKey: "demo", workspaceSlug: "orbit-studio", role: Role.ADMIN, joinedDaysAgo: 60 },
  { userKey: "chensiyu", workspaceSlug: "orbit-studio", role: Role.MEMBER, joinedDaysAgo: 55 },
];

export type StatusMatrix = Record<TaskStatus, number>;

export type DomainKey = "core" | "app" | "web" | "data" | "ops" | "design" | "brand";

export type ProjectSeed = {
  key: string;
  name: string;
  workspaceSlug: string;
  icon: string;
  description: string;
  createdDaysAgo: number;
  domain: DomainKey;
  statusMatrix: StatusMatrix;
  deletedTaskCount: number;
  hiddenTaskCount: number;
  deletedDaysAgo?: number;
  hiddenStatusMatrix?: StatusMatrix;
};

const ZERO_MATRIX: StatusMatrix = {
  [TaskStatus.BACKLOG]: 0,
  [TaskStatus.TODO]: 0,
  [TaskStatus.IN_PROGRESS]: 0,
  [TaskStatus.IN_REVIEW]: 0,
  [TaskStatus.DONE]: 0,
  [TaskStatus.CANCELLED]: 0,
};

export const PROJECTS: ProjectSeed[] = [
  {
    key: "CORE",
    name: "核心平台",
    workspaceSlug: "xingyun-tech",
    icon: "🚀",
    description: "团队协作核心产品：工作区、项目、任务与实时通知。",
    createdDaysAgo: 200,
    domain: "core",
    statusMatrix: {
      [TaskStatus.BACKLOG]: 6,
      [TaskStatus.TODO]: 9,
      [TaskStatus.IN_PROGRESS]: 10,
      [TaskStatus.IN_REVIEW]: 7,
      [TaskStatus.DONE]: 34,
      [TaskStatus.CANCELLED]: 4,
    },
    deletedTaskCount: 3,
    hiddenTaskCount: 0,
  },
  {
    key: "APP",
    name: "移动端",
    workspaceSlug: "xingyun-tech",
    icon: "📱",
    description: "移动端 App：登录、推送、离线缓存与弱网体验。",
    createdDaysAgo: 160,
    domain: "app",
    statusMatrix: {
      [TaskStatus.BACKLOG]: 4,
      [TaskStatus.TODO]: 6,
      [TaskStatus.IN_PROGRESS]: 7,
      [TaskStatus.IN_REVIEW]: 5,
      [TaskStatus.DONE]: 23,
      [TaskStatus.CANCELLED]: 3,
    },
    deletedTaskCount: 2,
    hiddenTaskCount: 0,
  },
  {
    key: "WEB",
    name: "官网与增长",
    workspaceSlug: "xingyun-tech",
    icon: "🌐",
    description: "官网、落地页与增长实验，关注首屏性能和转化。",
    createdDaysAgo: 120,
    domain: "web",
    statusMatrix: {
      [TaskStatus.BACKLOG]: 3,
      [TaskStatus.TODO]: 4,
      [TaskStatus.IN_PROGRESS]: 5,
      [TaskStatus.IN_REVIEW]: 4,
      [TaskStatus.DONE]: 19,
      [TaskStatus.CANCELLED]: 1,
    },
    deletedTaskCount: 1,
    hiddenTaskCount: 0,
  },
  {
    key: "DATA",
    name: "数据与分析",
    workspaceSlug: "xingyun-tech",
    icon: "📊",
    description: "指标口径、完成趋势、团队工作量与数据导出。",
    createdDaysAgo: 80,
    domain: "data",
    statusMatrix: {
      [TaskStatus.BACKLOG]: 2,
      [TaskStatus.TODO]: 3,
      [TaskStatus.IN_PROGRESS]: 4,
      [TaskStatus.IN_REVIEW]: 3,
      [TaskStatus.DONE]: 13,
      [TaskStatus.CANCELLED]: 1,
    },
    deletedTaskCount: 1,
    hiddenTaskCount: 0,
  },
  {
    key: "OPS",
    name: "运营后台",
    workspaceSlug: "xingyun-tech",
    icon: "🛠️",
    description: "内部运营后台，已下线并进入回收站。",
    createdDaysAgo: 180,
    domain: "ops",
    statusMatrix: { ...ZERO_MATRIX },
    deletedTaskCount: 0,
    hiddenTaskCount: 12,
    deletedDaysAgo: 20,
    hiddenStatusMatrix: {
      [TaskStatus.BACKLOG]: 2,
      [TaskStatus.TODO]: 3,
      [TaskStatus.IN_PROGRESS]: 2,
      [TaskStatus.IN_REVIEW]: 2,
      [TaskStatus.DONE]: 2,
      [TaskStatus.CANCELLED]: 1,
    },
  },
  {
    key: "DSGN",
    name: "设计系统",
    workspaceSlug: "orbit-studio",
    icon: "🎨",
    description: "跨产品复用的组件、Token 与设计规范。",
    createdDaysAgo: 110,
    domain: "design",
    statusMatrix: {
      [TaskStatus.BACKLOG]: 3,
      [TaskStatus.TODO]: 4,
      [TaskStatus.IN_PROGRESS]: 4,
      [TaskStatus.IN_REVIEW]: 3,
      [TaskStatus.DONE]: 17,
      [TaskStatus.CANCELLED]: 1,
    },
    deletedTaskCount: 1,
    hiddenTaskCount: 0,
  },
  {
    key: "BRAND",
    name: "品牌官网",
    workspaceSlug: "orbit-studio",
    icon: "✨",
    description: "品牌叙事、案例包装与对外官网交付。",
    createdDaysAgo: 90,
    domain: "brand",
    statusMatrix: {
      [TaskStatus.BACKLOG]: 1,
      [TaskStatus.TODO]: 2,
      [TaskStatus.IN_PROGRESS]: 2,
      [TaskStatus.IN_REVIEW]: 1,
      [TaskStatus.DONE]: 12,
      [TaskStatus.CANCELLED]: 0,
    },
    deletedTaskCount: 0,
    hiddenTaskCount: 0,
  },
];

export function projectTaskCounts(project: ProjectSeed): {
  visible: number;
  deleted: number;
  hidden: number;
  total: number;
} {
  const visible = Object.values(project.statusMatrix).reduce((sum, count) => sum + count, 0);
  const hidden = project.hiddenTaskCount;
  return {
    visible,
    deleted: project.deletedTaskCount,
    hidden,
    total: visible + project.deletedTaskCount + hidden,
  };
}

export const EXPECTED = {
  users: USERS.length,
  workspaces: WORKSPACES.length,
  memberships: MEMBERSHIPS.length,
  projects: PROJECTS.length,
  visibleProjects: PROJECTS.filter((project) => project.deletedDaysAgo === undefined).length,
  taskRows: PROJECTS.reduce((sum, project) => sum + projectTaskCounts(project).total, 0),
  visibleTasks: PROJECTS.reduce((sum, project) => sum + projectTaskCounts(project).visible, 0),
  labels: 12,
  notifications: 32,
  invitations: 4,
  preferences: MEMBERSHIPS.length,
};

export type LabelSeed = {
  workspaceSlug: string;
  name: string;
  color: string;
};

export const LABELS: LabelSeed[] = [
  { workspaceSlug: "xingyun-tech", name: "缺陷", color: "#dc2626" },
  { workspaceSlug: "xingyun-tech", name: "新功能", color: "#2563eb" },
  { workspaceSlug: "xingyun-tech", name: "体验优化", color: "#7c3aed" },
  { workspaceSlug: "xingyun-tech", name: "性能", color: "#d97706" },
  { workspaceSlug: "xingyun-tech", name: "安全", color: "#0f766e" },
  { workspaceSlug: "xingyun-tech", name: "文档", color: "#6b7280" },
  { workspaceSlug: "xingyun-tech", name: "技术债", color: "#0891b2" },
  { workspaceSlug: "xingyun-tech", name: "待验收", color: "#db2777" },
  { workspaceSlug: "orbit-studio", name: "设计稿", color: "#db2777" },
  { workspaceSlug: "orbit-studio", name: "品牌", color: "#7c3aed" },
  { workspaceSlug: "orbit-studio", name: "交付", color: "#059669" },
  { workspaceSlug: "orbit-studio", name: "反馈", color: "#d97706" },
];

export const DOMAIN_OBJECTS: Record<DomainKey, string[]> = {
  core: [
    "看板拖拽排序",
    "任务筛选器",
    "评论编辑器",
    "工作区成员邀请",
    "权限校验",
    "全局搜索",
    "通知中心",
    "任务详情抽屉",
    "批量操作",
    "快捷键",
    "活动时间线",
    "任务编号生成",
    "会话过期处理",
    "SSE 断线重连",
    "游标分页",
    "标签管理",
    "任务状态流转",
    "审计日志",
    "邀请链接",
    "个人偏好设置",
    "看板列折叠",
    "任务复制",
    "附件上传",
    "富文本粘贴",
    "移动端适配",
  ],
  app: [
    "移动端登录",
    "消息推送",
    "离线缓存",
    "手势操作",
    "首屏加载",
    "表单输入",
    "图片预览",
    "弱网重试",
    "深色模式",
    "底部安全区",
    "任务列表滚动性能",
    "扫码登录",
    "通知权限引导",
    "本地草稿",
    "下拉刷新",
    "版本更新提示",
    "头像裁剪",
    "搜索历史",
    "手势返回",
    "横竖屏切换",
  ],
  web: [
    "官网首屏",
    "SEO 元信息",
    "定价页",
    "客户案例",
    "构建产物体积",
    "落地页埋点",
    "导航栏",
    "页脚链接",
    "博客列表",
    "文档站搜索",
    "Cookie 同意",
    "多语言切换",
    "表单提交",
    "图片懒加载",
    "静态资源缓存",
    "404 页面",
    "分享卡片",
    "邮件订阅",
  ],
  data: [
    "指标口径",
    "完成趋势",
    "团队工作量",
    "项目进度",
    "数据导出",
    "埋点校验",
    "漏斗分析",
    "留存报表",
    "实时看板",
    "数据质量校验",
    "离线调度",
    "用户分群",
    "折线图渲染",
    "空数据状态",
    "时区处理",
    "权限过滤",
    "报表订阅",
    "指标字典",
  ],
  ops: [
    "运营活动配置",
    "优惠券发放",
    "用户分群",
    "消息触达",
    "渠道归因",
    "A/B 实验",
    "后台权限",
    "操作审计",
    "批量导入",
    "数据看板",
    "模板管理",
    "审核流程",
  ],
  design: [
    "按钮组件",
    "表单组件",
    "弹窗组件",
    "颜色 Token",
    "字体规范",
    "间距体系",
    "图标库",
    "暗色主题",
    "无数据插画",
    "加载骨架",
    "导航组件",
    "表格样式",
    "标签样式",
    "无障碍对比度",
    "设计稿标注",
    "组件文档",
    "版本发布说明",
    "多端适配规范",
  ],
  brand: [
    "品牌首页",
    "案例详情页",
    "视觉规范",
    "品牌视频",
    "社交媒体素材",
    "展会物料",
    "客户证言",
    "服务介绍页",
    "团队介绍",
    "联系表单",
    "招聘页面",
    "品牌色应用",
    "图片版权清单",
    "多语言文案",
    "SEO 描述",
    "分享海报",
  ],
};

export const VERBS = [
  "实现",
  "优化",
  "修复",
  "重构",
  "设计",
  "接入",
  "迁移",
  "排查",
  "补充",
  "拆分",
  "梳理",
  "完善",
  "调整",
  "联调",
  "上线",
  "评估",
];

export const GOALS = [
  "缩短常用路径",
  "降低弱网失败率",
  "统一字段口径",
  "减少首屏等待",
  "提升灰度可控性",
  "补齐错误提示",
  "降低维护成本",
  "减少重复请求",
  "提高数据一致性",
  "改善移动端体验",
];

export const SCENARIOS = [
  "大项目下",
  "弱网环境",
  "高并发场景",
  "旧数据兼容",
  "多端同步时",
  "灰度期间",
  "权限收紧后",
  "深夜低峰期",
];

export const PROBLEMS = [
  "状态不同步",
  "样式错位",
  "请求重复",
  "数据丢失",
  "时区偏差",
  "权限绕过",
  "加载卡顿",
  "内存占用偏高",
  "提示不清晰",
];

export const ASPECTS = [
  "错误提示",
  "空值处理",
  "边界场景",
  "监控埋点",
  "自动化用例",
  "错误码",
  "加载状态",
  "权限边界",
];

export const COMMENT_TEMPLATES: Record<string, string[]> = {
  progress: [
    "这块我先按事件驱动起了一版，主流程已经跑通，明天补测试。",
    "接口已经联调完，剩下前端状态同步和异常提示。",
    "今天把主分支的冲突处理完了，晚点提一版给产品验收。",
    "方案评审通过，按拆分的三个子任务并行推进。",
    "本地和预发都验证过，正在补监控和告警。",
    "先做了一版可用的交互，视觉细节等设计确认后再收。",
    "数据迁移脚本已经写好，先在测试库跑了一遍。",
    "灰度开关加上了，默认关闭，下周一开始放量。",
  ],
  review: [
    "看了一遍实现，状态判断散落在三个组件里，建议抽一个领域函数统一处理。",
    "权限校验只在前端做了，服务端还需要补一层，避免绕过。",
    "这个查询缺了软删除过滤，回收站里的数据会混进列表。",
    "建议把时间格式统一成 UTC 存储、本地展示，避免时区偏差。",
    "错误码和提示文案对不上，最好抽一张映射表，后面加语言也方便。",
    "这里并发写同一个任务会有覆盖风险，建议加乐观锁版本号。",
    "分页游标最好带稳定排序字段，否则翻页可能丢行。",
    "建议补一条失败重试的用例，网络抖动时体验会好很多。",
  ],
  clarify: [
    "确认一下，这个边界是只处理当前工作区，还是跨工作区也要覆盖？",
    "截止日期是按自然日还是工作日计算？需求里没有写清楚。",
    "这里的「管理员」包含 OWNER 吗？权限文档里两种说法都有。",
    "空数组和未加载这两种状态要分开展示吗？",
    "如果成员被移出工作区，他创建的任务还保留吗？",
    "这个入口只在桌面端出现，移动端是否也需要？",
  ],
  blocker: [
    "目前卡在权限模型对齐，已经和运维同步，预计周四给结论。",
    "测试环境数据库连不上，正在等基础设施同学处理。",
    "设计稿还差暗色主题的规范，先按现有 Token 做，后面再统一。",
    "第三方接口今天限流，联调进度受影响，明天早上重试。",
    "依赖的组件库版本还没发布，暂时用临时实现顶一下。",
    "灰度环境缺少埋点权限，数据验证要等权限开通。",
  ],
  test: [
    "在预发环境回归了一遍，主流程正常；边界场景还需要补一条用例。",
    "新增了三个用例，覆盖空值、重复提交和权限不足。",
    "并发场景用脚本压了一轮，暂时没有出现编号冲突。",
    "移动端真机验证通过，弱网下重试逻辑符合预期。",
    "回收站恢复流程走通了，软删除过滤也正常。",
    "通知未读数在切换工作区后刷新正常，之前的问题已修复。",
  ],
  done: [
    "已经合入，灰度期间指标稳定，可以关单了。",
    "验收通过，文档和变更记录都补齐了。",
    "上线后观察了一天，没有新增错误，先收尾。",
    "和产品确认过，剩余问题拆到下一个迭代处理。",
    "回归完成，相关埋点数据符合预期。",
    "这次改动范围可控，已经同步给值班同学。",
  ],
};

export type InvitationSeed = {
  workspaceSlug: string;
  email: string;
  role: Role;
  invitedByEmail: string;
  expiresInDays: number;
  acceptedDaysAgo: number | null;
};

export const INVITATIONS: InvitationSeed[] = [
  {
    workspaceSlug: "xingyun-tech",
    email: "wangyu@xingyun.dev",
    role: Role.MEMBER,
    invitedByEmail: DEMO_EMAIL,
    expiresInDays: 5,
    acceptedDaysAgo: null,
  },
  {
    workspaceSlug: "xingyun-tech",
    email: "lizhi@xingyun.dev",
    role: Role.VIEWER,
    invitedByEmail: DEMO_EMAIL,
    expiresInDays: 7,
    acceptedDaysAgo: null,
  },
  {
    workspaceSlug: "xingyun-tech",
    email: "tangke@xingyun.dev",
    role: Role.VIEWER,
    invitedByEmail: DEMO_EMAIL,
    expiresInDays: -20,
    acceptedDaysAgo: 25,
  },
  {
    workspaceSlug: "xingyun-tech",
    email: "former@xingyun.dev",
    role: Role.MEMBER,
    invitedByEmail: DEMO_EMAIL,
    expiresInDays: -3,
    acceptedDaysAgo: null,
  },
];

// Barrel — 11 M2-W2 scene components + shared CLASS A SceneLayout.
// Consumed by the wave-3 B-4 router. Convention matches src/components/index.ts
// (no-extension specifiers; bundler moduleResolution). Scenes are default-exported.

export { default as AgentDispatch } from "./AgentDispatch"; // task 2.7 (CLASS A)
export { default as CrmSidebarMock } from "./CrmSidebarMock"; // task 2.12 (CLASS B)
export { default as CrossEntityProcess } from "./CrossEntityProcess"; // task 2.8 (CLASS A)
export { default as DecisionRouting } from "./DecisionRouting"; // task 2.9 (CLASS A)
export { default as EmailDigestMock } from "./EmailDigestMock"; // task 2.11 (CLASS B)
export { default as EntityDetail } from "./EntityDetail"; // task 2.5 (CLASS A)
export { default as Launcher } from "./Launcher"; // task 2.2 (CLASS A)
export { default as Portfolio } from "./Portfolio"; // task 2.3 (CLASS A)
export { default as RiskFeed } from "./RiskFeed"; // task 2.4 (CLASS A)
export type { SceneLayoutProps } from "./SceneLayout";
export { SceneLayout } from "./SceneLayout";
export { default as SlackMock } from "./SlackMock"; // task 2.10 (CLASS B)
export { default as TaskAssignment } from "./TaskAssignment"; // task 2.6 (CLASS A)

export type WProps = { small?: string; wide?: string; label?: string; url?: string; empty: string };
type W = { updateSnapshot(p: WProps): void; updateTimeline(e: { date: Date; props: WProps }[]): void };
const none: W = { updateSnapshot() {}, updateTimeline() {} };
export const HedefWidget = none;
export const PanoWidget = none;

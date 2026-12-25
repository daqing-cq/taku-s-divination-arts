declare const DAY_MS = 86400000;
declare const HOUR_MS = 3600000;
export type BeijingWall = {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
    second: number;
};
export type WallToUtcResult = {
    utcMs: number;
    /** 该墙钟时刻因夏令时拨回而出现两次（取了较早的一次） */
    ambiguous: boolean;
    /** 该墙钟时刻因夏令时拨快而不存在（已顺延） */
    skipped: boolean;
};
/** 某一 UTC 时刻的北京时区偏移（毫秒，东八区为 +28800000） */
export declare function shanghaiOffsetMs(utcMs: number): number;
/** UTC 时间戳 → 北京墙上时间（年月日时分秒，不受运行环境影响时区影响） */
export declare function beijingParts(timestampMs: number): BeijingWall & {
    millisecond: number;
};
/** 北京墙上时间 → "YYYY-MM-DD HH:mm:ss" */
export declare function formatBeijing(timestampMs: number): string;
/**
 * 北京墙上时间 → UTC 时间戳。输入必须是真实存在的公历日期（2 月 30 日之类直接报错）。
 */
export declare function beijingWallToUtc(w: BeijingWall): WallToUtcResult;
export { DAY_MS, HOUR_MS };

/** Normalize logger options supplied by the host application. */
import path from "node:path";
import type { LogDirKey, LogLevelName } from "./types.js";

export type LogMode = "child" | "off";

export interface LogConfig {
  level: LogLevelName;
  mode: LogMode;
  /** 绝对路径 */
  logDir: string;
  retentionDays: number;
  maxFileMb: number;
  /** 主进程净化上限：单个字符串长度（用 length 近似字节）/ 遍历节点数 */
  bodyMaxBytes: number;
  bodyMaxNodes: number;
  /** 逗号分隔，传给子进程做脱敏 */
  redactPaths: string;
  redactCensor: string;
  maxBufferBytes: number;
  stdout: boolean;
  timezone: string;
}

export interface LogDirs {
  root: string;
  router: string;
  log: string;
}

export interface LogConfigOptions {
  /** logDir 相对路径的基准目录（一般是包根） */
  baseDir: string;
  logDir?: string;
  level?: LogLevelName;
  mode?: LogMode;
  retentionDays?: number;
  maxFileMb?: number;
  bodyMaxBytes?: number;
  bodyMaxNodes?: number;
  redactPaths?: string;
  redactCensor?: string;
  maxBufferBytes?: number;
  stdout?: boolean;
  timezone?: string;
}

export function loadLogConfig(options: LogConfigOptions): LogConfig {
  const rawDir = options.logDir ?? "logs";
  return {
    level: options.level ?? "info",
    mode: options.mode ?? "child",
    logDir: path.isAbsolute(rawDir) ? rawDir : path.join(options.baseDir, rawDir),
    retentionDays: options.retentionDays ?? 30,
    maxFileMb: options.maxFileMb ?? 10,
    bodyMaxBytes: options.bodyMaxBytes ?? 16 * 1024,
    bodyMaxNodes: options.bodyMaxNodes ?? 2000,
    redactPaths: options.redactPaths ?? "",
    redactCensor: options.redactCensor ?? "[Redacted]",
    maxBufferBytes: options.maxBufferBytes ?? 4 * 1024 * 1024,
    stdout: options.stdout ?? false,
    timezone: options.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? "UTC",
  };
}

/**
 * 目录推导的唯一出处（writer / retention / viewer 都用它）。
 */
export function resolveLogDirs(config: Pick<LogConfig, "logDir">): LogDirs {
  const root = config.logDir;
  return { root, router: path.join(root, "router"), log: path.join(root, "log") };
}

/** 取某个逻辑类型对应的目录 */
export function dirFor(dirs: LogDirs, key: LogDirKey): string {
  return key === "router" ? dirs.router : dirs.log;
}

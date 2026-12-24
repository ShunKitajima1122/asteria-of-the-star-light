// ゲームのスクリプトで使える、言語の外の物。ここにない setTimeout・fetch・require などは、ゲームの中では使えない
declare const console: {
  /** 記録(コンテンツログ)に書く。log・info・warn・error の違いは、記録での印だけ */
  log(...a: any[]): void;
  info(...a: any[]): void;
  warn(...a: any[]): void;
  error(...a: any[]): void;
};

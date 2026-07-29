/**
 * @将compile生成的函数字符串变成函数导出到vue/src/index.ts
 * @param template
 * @param options
 * @returns
 */
declare function compileToFunction(template: any, options?: any): any;
export { compileToFunction as compile };

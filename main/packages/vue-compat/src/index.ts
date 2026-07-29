import { compile } from "@vue/compiler-core";

/**
 * @将compile生成的函数字符串变成函数导出到vue/src/index.ts
 * @param template 
 * @param options 
 * @returns 
 */
function compileToFunction(template, options?) {
    const { code } = compile(template, options)
    // new Function(args:string[])
    const render = new Function(code)()
    return render
}
export { compileToFunction as compile }
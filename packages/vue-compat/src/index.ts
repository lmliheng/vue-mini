import { compile } from "@vue/compiler-core";
import { registerRuntimeCompiler } from "packages/runtime-core/src/component";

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

/**
 * 注册 compiler
 */
registerRuntimeCompiler(compileToFunction)

export { compileToFunction as compile }



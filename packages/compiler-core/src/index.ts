import { baseCompile } from "./compile";
// import { createVNode } from "packages/runtime-core/src/vnode";
export function compile(template: string, options) {
    return baseCompile(template, options)
}

import { createRenderer } from "@vue/runtime-core";
import { extend } from "@vue/shared";
import { nodeOps } from "./nodeOps";
import { patchProp } from "./patchProp";
import { isString } from "@vue/shared";

const RendererOptions = extend({ patchProp }, nodeOps)
let renderer

/**
 * @首次调用并缓存，后续使用避免再次创建
 * 使用nodeops和patch可以实现平台迁移，如小程序，webGL等
 */
function ensureRenderer() {
    return renderer || (renderer = createRenderer(RendererOptions))
}

/**
 * 创建并生成 app 实例
 */
export const createApp = (...args) => {
    const app = ensureRenderer().createApp(...args)

    // 获取到 mount 挂载方法
    const { mount } = app
    // 对该方法进行重构，标准化 container，在重新触发 mount 进行挂载
    app.mount = (containerOrSelector: Element | string) => {
        const container = normalizeContainer(containerOrSelector)
        if (!container) return
        mount(container)
    }

    return app
}



/**
 * 导出render
 * @param args 
 */
export const render = (...args) => {
    ensureRenderer().render(...args)
}




/**
 * 标准化 container 容器
 */
function normalizeContainer(container: Element | string): Element | null {
    if (isString(container)) {
        const res = document.querySelector(container)
        return res
    }
    return container
}
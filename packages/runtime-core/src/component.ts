import { reactive } from "@vue/reactivity"
import { isFunction, isObject } from "@vue/shared"
import { onBeforeMount, onMounted } from "./apiLifecycle"
let uid = 0


/**
 * 根据虚拟DOM创建组件实例
 */
export function createComponentInstance(vnode) {
    const type = vnode.type
    const instance = {
        // FIXME：isMounted在哪。
        uid: uid++,
        vnode,
        type, // 组件类型
        subTree: null!, // render函数返回值
        effect: null!, //reactiveEffect实例
        update: null!,
        render: null!,//组件内的render函数

        isMounted: false,
        bc: null,
        c: null,
        bm: null,
        m: null,
    }
    return instance
}

/**
 * 规范化组件实例数据
 * 这有什么用?把type里的render函数赋给了instance的render属性
 */
export function setupComponent(instance) {
    const setupResult = setupStatefulComponent(instance)
    return setupResult

}

function setupStatefulComponent(instance) {
    //NOTE: instance.type.setup属性是在哪定义的
    // 在type找到setup属性
    const component = instance.type
    const { setup } = component
    if (setup) {
        const setupResult = setup()
        handleSetResult(instance, setupResult)
    } else {
        finishComponentSetup(instance)
    }
}

function finishComponentSetup(instance) {
    const Component = instance.type

    // 组件不存在时才重新赋值
    if (!instance.render) {
        // 存在编辑器，并且组件中不包含 render 函数，同时包含 template 模板，则直接使用编辑器进行编辑，得到 render 函数
        if (compile && !Component.render) {
            if (Component.template) {
                // 这里就是 runtime 模块和 compile 模块结合点
                const template = Component.template
                Component.render = compile(template)
            }
        }
        instance.render = Component.render
    }

    // NOTE: 改变options中的this指向
    applyOptions(instance)
}


function applyOptions(instance) {

    // instance type的data属性 和 dataOptions使用同一内存
    const {
        data: dataOptions,
        beforeCreate,
        created,
        beforeMount,
        mounted
    } = instance.type

    if (beforeCreate) {
        callHook(beforeCreate, instance.data)
    }

    if (dataOptions) {
        const data = dataOptions()
        if (isObject(data)) {
            // 数据是对象就进入reactive
            instance.data = reactive(data)
        }
    }

    if (created) {
        callHook(created, instance.data)
    }

    // NOTE: 这种写法
    function registerLifecycleHook(register: Function, hook?: Function) {
        register(hook?.bind(instance.data), instance)
    }
    registerLifecycleHook(onBeforeMount, beforeMount) //执行register（hook，instance）
    registerLifecycleHook(onMounted, mounted)
}

function callHook(hook: Function, proxy) {
    hook.bind(proxy)()
}



export function handleSetResult(instance, setupResult) {
    if (isFunction(setupResult)) {
        instance.render = setupResult
    }
    finishComponentSetup(instance)

}


/**
 * 编辑器实例
 */
let compile

/**
 * 用来注册编译器的运行时
 */
export function registerRuntimeCompiler(_compile: any) {
    compile = _compile
}
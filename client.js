// whitebox-testing — browser (client) half.
// Lazy-CJS bundle protocol (window.__ModuleLoader__.load with a factory
// returning cordis-plugin exports), same stance as @liustack/modlens: no
// build step, no imports of dsh client packages. React comes from the
// factory's require; everything else is plain DOM styled with DSH CSS vars.
window.__ModuleLoader__.load({
  id: 'dsh-plugin-whitebox-testing',
  factory: (require) => {
    var module = { exports: {} }
    var exports = module.exports
    var react = require('react')
    var h = react.createElement
    var useState = react.useState
    var useEffect = react.useEffect

    var ROUTE = '/whitebox/config'
    var DETECT = '/whitebox/detect'
    var PICK = '/whitebox/pick-dir'

    var TEXT = {
      title: '白盒测试配置',
      subtitle: 'White-box Testing Settings',
      modeProject: '全项目测试',
      modeProjectDesc: '对整个项目逐模块做白盒测试，输出完整证据链（结构分析 / 用例 / 覆盖率 / 报告）',
      modeChange: '更改点测试',
      modeChangeDesc: '只测更改单改动的地方：贴飞书链接或截图，生成定向用例和变更点报告',
      rootRow: '项目总工程目录（一键识别源码 / 头文件 / 模块）',
      pick: '选择目录',
      detect: '自动识别',
      detecting: '识别中…',
      picking: '请在系统弹窗中选择目录…',
      detected: '已识别',
      sourceRoot: '被测源码根目录',
      includeDirs: '附加头文件目录（逗号分隔）',
      sourceTag: '覆盖率源过滤标记',
      modules: '测试模块（点击勾选要测的模块）',
      modulesHint: '先点「自动识别」生成模块列表',
      toolchain: '工具链',
      gcc: 'GCC 路径（留空自动探测）',
      gcov: 'GCOV 路径（留空自动探测）',
      thresholds: '覆盖率门禁',
      minLine: '行覆盖 %',
      minBranch: '分支覆盖 %',
      testRoot: '测试工程目录',
      changeLink: '飞书更改单链接（或在对话里直接发截图）',
      changeModule: '目标模块（点击选择）',
      changePoints: '变更点简述（改前 → 改后，一行一个）',
      changePrefix: '用例前缀',
      changePrefixValue: 'CD（自动生成 CD01、CD02…）',
      reportDir: '报告输出目录',
      reload: '重新读取',
      save: '保存',
      openFile: '打开配置文件',
      close: '关闭',
      saving: '保存中…',
      loading: '读取中…',
      saved: '已保存到 whitebox.config.json',
      loaded: '已读取当前配置',
      reloaded: '已重新读取',
      opened: '已请求系统编辑器打开配置文件',
      needWorkspace: '请先选择项目总工程目录',
      needSourceRoot: '请先点「自动识别」或填写源码根目录',
      routeOff: '宿主路由不可用：请在 Web 面板下运行 DSH，并确认插件已安装激活（可尝试在插件管理里重装本插件）',
      fetchFail: '请求失败：',
    }

    function section (title, hint) {
      return h('div', { style: { margin: '14px 0 8px' } },
        h('div', {
          style: {
            fontSize: 13, fontWeight: 600,
            color: 'var(--dsw-alias-label-primary, #191919)',
          },
        }, title),
        hint ? h('div', {
          style: {
            fontSize: 11, lineHeight: '16px', marginTop: 2,
            color: 'var(--dsw-alias-label-tertiary, #999)',
          },
        }, hint) : null)
    }

    function row (label, control) {
      return h('div', { style: { marginBottom: 10 } },
        h('div', {
          style: {
            fontSize: 12, lineHeight: '18px', marginBottom: 4,
            color: 'var(--dsw-alias-label-secondary, #666)',
          },
        }, label),
        control)
    }

    var inputStyle = {
      width: '100%', boxSizing: 'border-box', padding: '6px 8px',
      fontSize: 13, borderRadius: 6,
      border: '1px solid var(--dsw-alias-border-l2, #d9d9d9)',
      background: 'var(--dsw-alias-bg-layer-3, #fff)',
      color: 'var(--dsw-alias-label-primary, #191919)',
    }

    var primaryBtn = {
      padding: '6px 14px', fontSize: 13, borderRadius: 6, cursor: 'pointer',
      border: '1px solid transparent',
      background: 'var(--dsw-alias-brand-primary, #2b5fd9)', color: '#fff',
    }
    var ghostBtn = {
      padding: '6px 14px', fontSize: 13, borderRadius: 6, cursor: 'pointer',
      border: '1px solid var(--dsw-alias-border-l2, #d9d9d9)',
      background: 'var(--dsw-alias-bg-layer-2, transparent)',
      color: 'var(--dsw-alias-label-primary, #191919)',
    }
    function chipStyle (on) {
      return {
        padding: '4px 12px', fontSize: 12, borderRadius: 14, cursor: 'pointer',
        border: on
          ? '1px solid var(--dsw-alias-brand-primary, #2b5fd9)'
          : '1px solid var(--dsw-alias-border-l2, #d9d9d9)',
        background: on
          ? 'var(--dsw-alias-brand-primary, #2b5fd9)'
          : 'var(--dsw-alias-bg-layer-2, transparent)',
        color: on ? '#fff' : 'var(--dsw-alias-label-primary, #191919)',
      }
    }

    function textInput (value, onChange, placeholder) {
      return h('input', {
        type: 'text', value: value, placeholder: placeholder || '',
        spellCheck: false,
        style: inputStyle,
        onChange: (e) => onChange(e.target.value),
      })
    }

    // clickable stepper: "- value +" that satisfies "点击即配"
    function stepper (value, onChange, min, max, step) {
      var n = parseFloat(value)
      if (isNaN(n)) n = min
      var clamp = (x) => Math.max(min, Math.min(max, x))
      var btn = {
        width: 28, height: 28, fontSize: 15, lineHeight: '26px', cursor: 'pointer',
        borderRadius: 6, border: '1px solid var(--dsw-alias-border-l2, #d9d9d9)',
        background: 'var(--dsw-alias-bg-layer-2, transparent)',
        color: 'var(--dsw-alias-label-primary, #191919)', padding: 0,
      }
      return h('div', { style: { display: 'flex', alignItems: 'center', gap: 6 } },
        h('button', {
          type: 'button', style: btn,
          onClick: () => onChange(String(clamp(n - step))),
        }, '−'),
        h('input', {
          type: 'text', value: String(value), style: Object.assign({}, inputStyle, {
            width: 64, textAlign: 'center', padding: '5px 4px',
          }),
          onChange: (e) => onChange(e.target.value),
        }),
        h('button', {
          type: 'button', style: btn,
          onClick: () => onChange(String(clamp(n + step))),
        }, '+'))
    }

    function normalize (form) {
      var cfg = {}
      cfg.mode = form.mode
      cfg.test_root = form.test_root.trim() || 'whitebox-test'
      if (form.source_root.trim()) cfg.source_root = form.source_root.trim()
      var inc = form.include_dirs.split(',').map((s) => s.trim()).filter(Boolean)
      if (inc.length) cfg.include_dirs = inc
      if (form.source_tag.trim()) cfg.source_tag = form.source_tag.trim()
      if (form.gcc.trim()) cfg.gcc = form.gcc.trim()
      if (form.gcov.trim()) cfg.gcov = form.gcov.trim()
      var ml = parseFloat(form.min_line)
      if (!isNaN(ml)) cfg.min_line = ml
      var mb = parseFloat(form.min_branch)
      if (!isNaN(mb)) cfg.min_branch = mb
      if (form.modules.length) cfg.modules = form.modules
      if (form.mode === 'change') {
        var ch = {}
        if (form.change_link.trim()) ch.link = form.change_link.trim()
        if (form.change_module) ch.module = form.change_module
        var pts = form.change_points.split('\n').map((s) => s.trim()).filter(Boolean)
        if (pts.length) ch.points = pts
        if (form.report_dir.trim()) ch.report_dir = form.report_dir.trim()
        ch.case_prefix = 'CD'
        cfg.change = ch
      }
      return cfg
    }

    function toForm (config) {
      var ch = (config.change && typeof config.change === 'object') ? config.change : {}
      return {
        mode: config.mode === 'change' ? 'change' : 'project',
        test_root: String(config.test_root || 'whitebox-test'),
        source_root: String(config.source_root || ''),
        include_dirs: Array.isArray(config.include_dirs) ? config.include_dirs.join(', ') : '',
        source_tag: String(config.source_tag || ''),
        gcc: String(config.gcc || ''),
        gcov: String(config.gcov || ''),
        min_line: config.min_line !== undefined ? String(config.min_line) : '85',
        min_branch: config.min_branch !== undefined ? String(config.min_branch) : '80',
        modules: Array.isArray(config.modules) ? config.modules.map(String) : [],
        change_link: String(ch.link || ''),
        change_module: String(ch.module || ''),
        change_points: Array.isArray(ch.points) ? ch.points.join('\n') : '',
        report_dir: String(ch.report_dir || 'test-docs'),
      }
    }

    function modeCard (key, title, desc, active, onClick) {
      return h('div', {
        onClick: onClick,
        style: {
          flex: 1, cursor: 'pointer', padding: '10px 12px', borderRadius: 10,
          border: active
            ? '2px solid var(--dsw-alias-brand-primary, #2b5fd9)'
            : '1px solid var(--dsw-alias-border-l2, #d9d9d9)',
          background: active
            ? 'var(--dsw-alias-bg-layer-3, #fff)'
            : 'var(--dsw-alias-bg-layer-2, transparent)',
        },
      },
      h('div', {
        style: {
          fontSize: 13, fontWeight: 600, marginBottom: 4,
          color: active
            ? 'var(--dsw-alias-brand-primary, #2b5fd9)'
            : 'var(--dsw-alias-label-primary, #191919)',
        },
      }, (active ? '● ' : '○ ') + title),
      h('div', {
        style: {
          fontSize: 11, lineHeight: '16px',
          color: 'var(--dsw-alias-label-tertiary, #999)',
        },
      }, desc))
    }

    function ConfigPanel (props) {
      var st = useState({
        workspace: '', form: toForm({}), detectedModules: [],
        note: TEXT.loading, busy: true, routeOk: true,
      })
      var state = st[0]
      var set = st[1]

      function patch (p) {
        set(function (prev) {
          var next = {}
          for (var k in prev) next[k] = prev[k]
          for (var k2 in p) next[k2] = p[k2]
          return next
        })
      }

      function patchForm (key, value) {
        set(function (prev) {
          var form = {}
          for (var k in prev.form) form[k] = prev.form[k]
          form[key] = value
          var next = {}
          for (var k2 in prev) next[k2] = prev[k2]
          next.form = form
          return next
        })
      }

      function load (msg) {
        patch({ busy: true, note: TEXT.loading })
        fetch(ROUTE)
          .then((r) => r.json().then((body) => ({ status: r.status, body: body })))
          .then((res) => {
            if (res.status === 403 || res.status === 404) {
              patch({ busy: false, routeOk: false, note: TEXT.routeOff })
              return
            }
            patch({
              busy: false, routeOk: true,
              workspace: res.body.workspace || '',
              form: toForm(res.body.config || {}),
              note: msg || TEXT.loaded,
            })
          })
          .catch((e) => patch({ busy: false, routeOk: false, note: TEXT.fetchFail + String(e) }))
      }

      useEffect(() => { load(TEXT.loaded) }, [])

      function pickDir () {
        patch({ busy: true, note: TEXT.picking })
        fetch(PICK, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({}),
        })
          .then((r) => r.json().then((body) => ({ status: r.status, body: body })))
          .then((res) => {
            if (res.status >= 400) throw new Error(res.body && res.body.error || res.status)
            if (res.body.canceled) { patch({ busy: false, note: TEXT.cancelPick }); return }
            patch({ workspace: res.body.path, note: TEXT.pickedDetecting })
            detect(res.body.path) // 选完目录自动识别，不用再点一次
          })
          .catch((e) => patch({ busy: false, note: TEXT.fetchFail + String(e) }))
      }

      function detect (wsOverride) {
        var ws = (typeof wsOverride === 'string' && wsOverride.trim()) ? wsOverride.trim() : state.workspace.trim()
        if (!ws) { patch({ note: TEXT.needWorkspace }); return }
        patch({ busy: true, note: TEXT.detecting })
        fetch(DETECT, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ workspace: ws }),
        })
          .then((r) => r.json().then((body) => ({ status: r.status, body: body })))
          .then((res) => {
            if (res.status >= 400) throw new Error(res.body && res.body.error || res.status)
            var d = res.body
            var form = {}
            for (var k in state.form) form[k] = state.form[k]
            form.source_root = d.source_root || form.source_root
            form.include_dirs = (d.include_dirs || []).join(', ')
            form.source_tag = d.source_tag || form.source_tag
            var names = (d.modules || []).map((m) => m.name)
            patch({
              busy: false, form: form, detectedModules: names,
              note: TEXT.detected + '：源码根 ' + (d.source_root || '?') +
                '，模块 ' + names.length + ' 个（共扫 ' + d.scanned_dirs + ' 目录）',
            })
          })
          .catch((e) => patch({ busy: false, note: TEXT.fetchFail + String(e) }))
      }

      function toggleModule (name) {
        var cur = state.form.modules
        var idx = cur.indexOf(name)
        var next = idx >= 0
          ? cur.filter((x) => x !== name).slice()
          : cur.concat([name])
        patchForm('modules', next)
      }

      function save () {
        if (!state.workspace.trim()) { patch({ note: TEXT.needWorkspace }); return }
        if (!state.form.source_root.trim()) { patch({ note: TEXT.needSourceRoot }); return }
        patch({ busy: true, note: TEXT.saving })
        fetch(ROUTE, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ workspace: state.workspace.trim(), config: normalize(state.form) }),
        })
          .then((r) => r.json().then((body) => ({ status: r.status, body: body })))
          .then((res) => {
            if (res.status >= 400) throw new Error(res.body && res.body.error || res.status)
            patch({ busy: false, note: TEXT.saved })
          })
          .catch((e) => patch({ busy: false, note: TEXT.fetchFail + String(e) }))
      }

      function openFile () {
        if (!state.workspace.trim()) { patch({ note: TEXT.needWorkspace }); return }
        fetch(ROUTE, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ workspace: state.workspace.trim(), open: true }),
        })
          .then((r) => r.json().then((body) => ({ status: r.status, body: body })))
          .then((res) => {
            if (res.status >= 400) throw new Error(res.body && res.body.error || res.status)
            patch({ note: TEXT.opened })
          })
          .catch((e) => patch({ note: TEXT.fetchFail + String(e) }))
      }

      var f = state.form
      var isChange = f.mode === 'change'
      var chips = state.detectedModules
      return h('div', {
        style: { maxHeight: '72vh', overflowY: 'auto', padding: 16 },
      },
      // ---- mode selector -------------------------------------------------
      h('div', { style: { display: 'flex', gap: 10 } },
        modeCard('project', TEXT.modeProject, TEXT.modeProjectDesc, !isChange,
          () => patchForm('mode', 'project')),
        modeCard('change', TEXT.modeChange, TEXT.modeChangeDesc, isChange,
          () => patchForm('mode', 'change'))),
      // ---- project root + auto detect ------------------------------------
      section('项目目录', '选好目录点「自动识别」，源码 / 头文件 / 模块自动填好'),
      h('div', { style: { display: 'flex', gap: 8 } },
        h('div', { style: { flex: 1 } },
          textInput(state.workspace, (v) => patch({ workspace: v }), '例如 D:\\Work\\my-project')),
        h('button', { type: 'button', onClick: pickDir, disabled: state.busy, style: ghostBtn }, TEXT.pick),
        h('button', { type: 'button', onClick: detect, disabled: state.busy, style: primaryBtn }, TEXT.detect)),
      row(TEXT.sourceRoot, textInput(f.source_root, (v) => patchForm('source_root', v), '自动识别后填入')),
      row(TEXT.includeDirs, textInput(f.include_dirs, (v) => patchForm('include_dirs', v), '自动识别后填入')),
      row(TEXT.sourceTag, textInput(f.source_tag, (v) => patchForm('source_tag', v), '默认取源码根末段')),
      // ---- project mode --------------------------------------------------
      !isChange ? h(react.Fragment, null,
        section(TEXT.modules, chips.length ? undefined : TEXT.modulesHint),
        chips.length ? h('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap' } },
          chips.map((name) => h('button', {
            type: 'button', key: name,
            style: chipStyle(f.modules.indexOf(name) >= 0),
            onClick: () => toggleModule(name),
          }, name))) : null,
        section(TEXT.thresholds, '不达标时 wb.py gate 返回非零退出码'),
        h('div', { style: { display: 'flex', gap: 20, marginBottom: 10 } },
          h('div', null,
            h('div', { style: { fontSize: 12, marginBottom: 4, color: 'var(--dsw-alias-label-secondary, #666)' } }, TEXT.minLine),
            stepper(f.min_line, (v) => patchForm('min_line', v), 0, 100, 5)),
          h('div', null,
            h('div', { style: { fontSize: 12, marginBottom: 4, color: 'var(--dsw-alias-label-secondary, #666)' } }, TEXT.minBranch),
            stepper(f.min_branch, (v) => patchForm('min_branch', v), 0, 100, 5))))
        : null,
      // ---- change mode ---------------------------------------------------
      isChange ? h(react.Fragment, null,
        section(TEXT.changePoints, '示例：除霜进入温度 -20℃ → -25℃'),
        h('textarea', {
          value: f.change_points, rows: 3,
          placeholder: '一行一个变更点：改前 → 改后',
          spellCheck: false,
          style: Object.assign({}, inputStyle, { resize: 'vertical' }),
          onChange: (e) => patchForm('change_points', e.target.value),
        }),
        section(TEXT.changeModule, chips.length ? TEXT.modulesHint.replace('先点「自动识别」生成模块列表', '自动识别后可点选') : TEXT.modulesHint),
        chips.length ? h('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 } },
          chips.map((name) => h('button', {
            type: 'button', key: name,
            style: chipStyle(f.change_module === name),
            onClick: () => patchForm('change_module', f.change_module === name ? '' : name),
          }, name))) : null,
        row(TEXT.changeLink, textInput(f.change_link, (v) => patchForm('change_link', v), 'https://xxx.feishu.cn/wiki/...')),
        h('div', { style: { display: 'flex', gap: 10 } },
          h('div', { style: { flex: 1 } }, row(TEXT.changePrefix, h('div', {
            style: Object.assign({}, inputStyle, {
              background: 'var(--dsw-alias-bg-layer-2, transparent)',
              color: 'var(--dsw-alias-label-tertiary, #999)', cursor: 'default',
            }),
          }, TEXT.changePrefixValue))),
          h('div', { style: { flex: 1 } }, row(TEXT.reportDir, textInput(f.report_dir, (v) => patchForm('report_dir', v), 'test-docs')))))
        : null,
      // ---- shared toolchain ----------------------------------------------
      section(TEXT.toolchain, '留空自动探测（MSYS2 ucrt64）'),
      h('div', { style: { display: 'flex', gap: 10 } },
        h('div', { style: { flex: 1 } }, row(TEXT.gcc, textInput(f.gcc, (v) => patchForm('gcc', v), 'C:/msys64/ucrt64/bin/gcc.exe'))),
        h('div', { style: { flex: 1 } }, row(TEXT.gcov, textInput(f.gcov, (v) => patchForm('gcov', v), 'C:/msys64/ucrt64/bin/gcov.exe')))),
      row(TEXT.testRoot, textInput(f.test_root, (v) => patchForm('test_root', v), 'whitebox-test')),
      // ---- footer --------------------------------------------------------
      h('div', {
        style: {
          fontSize: 12, lineHeight: '18px', minHeight: 18, margin: '10px 0',
          color: state.routeOk ? 'var(--dsw-alias-label-secondary, #666)' : '#c0392b',
        },
      }, state.note),
      h('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap' } },
        h('button', { type: 'button', onClick: save, disabled: state.busy, style: primaryBtn }, TEXT.save),
        h('button', { type: 'button', onClick: () => load(TEXT.reloaded), disabled: state.busy, style: ghostBtn }, TEXT.reload),
        h('button', { type: 'button', onClick: openFile, disabled: state.busy, style: ghostBtn }, TEXT.openFile),
        props && props.onClose
          ? h('button', { type: 'button', onClick: props.onClose, style: ghostBtn }, TEXT.close)
          : null))
    }

    // The sidebar-foot action cell: an icon button beside Settings that opens
    // the settings panel as a centered modal. The seat only hands us column
    // state (wide), so open/close is ours to manage.
    function WhiteboxEntry (props) {
      var st = useState(false)
      var open = st[0]
      var setOpen = st[1]
      var wide = props && props.wide
      return h(react.Fragment, null,
        h('button', {
          type: 'button',
          title: TEXT.title,
          'aria-label': TEXT.title,
          onClick: () => setOpen(!open),
          style: {
            display: 'flex', alignItems: 'center', gap: 8, width: '100%',
            padding: wide ? '6px 10px' : '6px', cursor: 'pointer',
            border: '1px solid transparent', borderRadius: 8,
            background: open ? 'var(--dsw-alias-bg-layer-3, rgba(127,127,127,.15))' : 'transparent',
            color: 'var(--dsw-alias-label-secondary, #666)',
          },
        },
        h('svg', {
          viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none',
          stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round',
          'stroke-linejoin': 'round', 'aria-hidden': 'true',
          style: { flexShrink: 0 },
        },
        h('rect', { x: 3, y: 3, width: 18, height: 18, rx: 3 }),
        h('path', { d: 'M7 9l2 2 4-4' }),
        h('path', { d: 'M7 16l2 2 4-4' }),
        h('path', { d: 'M15 9h3' }),
        h('path', { d: 'M15 16h3' })),
        wide ? h('span', {
          style: {
            flex: 1, textAlign: 'left', fontSize: 13,
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          },
        }, TEXT.title) : null),
      open
        ? h('div', {
          style: {
            position: 'fixed', inset: 0, zIndex: 1000,
            background: 'rgba(0,0,0,.35)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          },
          onClick: (e) => { if (e.target === e.currentTarget) setOpen(false) },
        },
        h('div', {
          style: {
            width: 560, maxWidth: '92vw', borderRadius: 12,
            background: 'var(--dsw-alias-bg-layer-2, #fff)',
            border: '1px solid var(--dsw-alias-border-l2, #d9d9d9)',
            boxShadow: '0 12px 40px rgba(0,0,0,.25)',
          },
        },
        h('div', {
          style: {
            padding: '14px 16px 0',
            borderBottom: '1px solid var(--dsw-alias-border-l2, #eee)',
          },
        },
        h('div', {
          style: {
            fontSize: 15, fontWeight: 600, paddingBottom: 10,
            color: 'var(--dsw-alias-label-primary, #191919)',
          },
        }, TEXT.title, h('span', {
          style: {
            marginLeft: 8, fontSize: 11, fontWeight: 400,
            color: 'var(--dsw-alias-label-tertiary, #999)',
          },
        }, TEXT.subtitle))),
        h(ConfigPanel, { onClose: () => setOpen(false) })))
        : null)
    }

    function apply (ctx) {
      // Reaching for an undeclared service throws in cordis ("service not
      // available"), and a throwing entry takes the WHOLE web boot down
      // ("web boot: 1 entry did not activate"). So: register through a
      // scoped ctx.inject(['slots']) like @liustack/modlens does, and never
      // let anything inside apply escape to the activator.
      if (typeof ctx.inject !== 'function') return
      try {
        ctx.inject(['slots'], (scope) => {
          var slots = scope && scope.slots
          if (!slots || typeof slots.inject !== 'function' || typeof slots.register !== 'function') return
          try {
            // Sidebar foot cell beside Settings (official example shape
            // from the slot catalog: inject returns the register result).
            slots.inject('sidebar.footer.action', () => slots.register({
              name: 'sidebar.footer.action',
              id: 'whitebox-testing',
              order: 120,
              label: TEXT.title,
            }, WhiteboxEntry))
            // Same form also lands on the Plugins page config tab (key =
            // package name, dsh 0.1.7+), mirroring the modlens registration.
            slots.inject('plugins.bundle.config', function * () {
              yield slots.register({
                name: 'plugins.bundle.config',
                key: 'dsh-plugin-whitebox-testing',
              }, ConfigPanel)
            })
          } catch (error) {
            console.error('[whitebox-testing] slot registration skipped: ' + error)
          }
        })
      } catch (error) {
        console.error('[whitebox-testing] apply skipped: ' + error)
      }
    }

    exports.apply = function (ctx) {
      try {
        apply(ctx)
      } catch (error) {
        console.error('[whitebox-testing] apply crashed: ' + error)
      }
    }
    exports.inject = []
    return module.exports
  },
})

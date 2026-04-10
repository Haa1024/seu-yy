// 核心状态
let running = false;
let success = false;
let stopManual = false;

// 全局参数
let pid, zxxx, me = '';
let sjhm = '';
let delay = 2000;

// ========== 1. 创建悬浮面板 ==========
function createPanel() {
  let panel = document.getElementById('seu-panel');
  if (panel) return;

  panel = document.createElement('div');
  panel.id = 'seu-panel';
  panel.style.cssText = `
    position: fixed; top: 30px; right: 30px; width: 360px;
    background: #1f2337; color: #fff; border-radius: 12px; padding: 14px;
    z-index: 999999; user-select: none; cursor: move; box-shadow: 0 0 10px rgba(0,0,0,0.3);
  `;

  panel.innerHTML = `
    <h3 style="margin:0 0 10px 0; font-size:16px;">🎓 东大预约助手</h3>
    <div style="margin-bottom:10px;">
      <label style="font-size:12px;">预约项目：</label>
      <select id="project-list" style="width:100%; padding:6px; background:#374151; color:#fff; border:none; border-radius:6px;">
        <option value="">加载中...</option>
      </select>
    </div>
    <div style="display:flex; gap:8px; margin-bottom:10px;">
      <button id="btn-refresh" style="flex:1; padding:6px; background:#3b82f6; color:#fff; border:none; border-radius:6px; cursor:pointer;">🔄 刷新项目</button>
      <button id="btn-start" style="flex:1; padding:6px; background:#22c55e; color:#fff; border:none; border-radius:6px; cursor:pointer;">开始预约</button>
      <button id="btn-stop" style="flex:1; padding:6px; background:#ef4444; color:#fff; border:none; border-radius:6px; cursor:pointer;">停止预约</button>
    </div>
    <div id="log-box" style="background:rgba(0,0,0,0.3); padding:8px; border-radius:6px; min-height:70px; font-size:12px; line-height:1.4;"></div>
  `;
  document.body.appendChild(panel);
  initDrag();
}

// ========== 2. 面板拖拽功能 ==========
function initDrag() {
  const panel = document.getElementById('seu-panel');
  let drag = false, x, y;
  panel.onmousedown = (e) => { drag=true; x=e.clientX-panel.offsetLeft; y=e.clientY-panel.offsetTop; };
  document.onmousemove = (e) => { if(!drag) return; panel.style.left=e.clientX-x+"px"; panel.style.top=e.clientY-y+"px"; panel.style.right="auto"; };
  document.onmouseup = () => drag=false;
}

// ========== 3. 日志输出 ==========
function log(text) {
  document.getElementById('log-box').innerText = text;
  console.log(text);
}

// ========== ✅ 绝杀版：唯一标识匹配，100%找到我的预约 ==========
async function getFinalMe() {
  try {
    // 1. 稳定获取初始me
    const initMe = document.defaultView.__me || document.querySelector('title')?.dataset.m;
    if (!initMe) {
      console.error("❌ 初始me获取失败");
      return "";
    }
    console.log('✅ 初始me:', initMe);

    // 2. 请求接口
    const resp = await fetch("/wjx/ctx", {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "X-Requested-With": "XMLHttpRequest"
      },
      body: `.me=${initMe}`
    });

    const res = await resp.json();
    if (!res.data) return "";

    // 3. 安全解析
    let env;
    try {
      env = JSON.parse(atob(res.data));
    } catch (e) {
      console.error("❌ 数据解析失败");
      return "";
    }

    // ==============================================
    // ✅ 唯一精准匹配：只靠 wjx.zxyy-wdyy 标识（你给的固定值）
    // ==============================================
    const targetMenu = env.menus?.find(item => 
      item.moduleEntityName === "wjx.zxyy-wdyy"
    );

    if (!targetMenu) {
      console.error("❌ 未找到菜单，打印所有菜单模块名：", env.menus?.map(i=>i.moduleEntityName));
      return "";
    }

    // 生成你要的最终me
    const finalMe = btoa(targetMenu.id);
    console.log('🎉 成功！正确me值：', finalMe);
    return finalMe;

  } catch (e) {
    console.error('❌ 获取me失败：', e);
    return "";
  }
}

// ========== 加载配置 ==========
async function loadConfig() {
  me = await getFinalMe();
  
  // 读取本地保存的手机号+间隔
  return new Promise(resolve => {
    chrome.storage.local.get(['sjhm', 'delay'], (res) => {
      sjhm = res.sjhm || '';
      delay = Number(res.delay) || 2000;
      resolve();
    });
  });
}

// ========== 加载预约项目列表 ==========
async function loadList() {
  await loadConfig();
  const select = document.getElementById('project-list');
  select.innerHTML = `<option value="">加载中...</option>`;

  if (!me) { 
    log("❌ 获取 .me 失败");
    select.innerHTML = `<option value="">获取失败</option>`; 
    return; 
  }
  if (!sjhm) { 
    log("❌ 请在点击拓展，弹出的页面中保存手机号"); 
    return; 
  }

  try {
    log("⏳ 加载预约列表...");
    const res = await fetch(`/wjx/zxyy/wdyy/ajaxList?page=1&limit=20&.me=${me}`, {
      method: "GET",
      headers: { "X-Requested-With": "XMLHttpRequest", "Accept": "application/json" },
      credentials: "include"
    });
    const data = await res.json();

    if (!data.data?.length) {
      log("❌ 无预约数据");
      select.innerHTML = `<option value="">无数据</option>`;
      return;
    }

    select.innerHTML = `<option value="">请选择项目</option>`;
    data.data.forEach(item => {
      const val = `${item.pid}|${item.zxxx?.pid}`;
      const text = `[${item.zt?.label}] ${item.zxxx?.ds?.name || '未知老师'} | PID:${item.pid}`;
      const opt = document.createElement("option");
      opt.value = val;
      opt.textContent = text;
      select.appendChild(opt);
    });
    log(`✅ 加载成功！`);
  } catch (e) {
    log(`❌ 加载失败`);
  }
}

// ========== 核心预约逻辑 ==========
async function startTask() {
  if (running) return log("⚠️ 已在运行中");
  
  const val = document.getElementById('project-list').value;
  if (!val) return log("❌ 请选择预约项目");

  [pid, zxxx] = val.split("|");
  running = true; success = false; stopManual = false;
  let count = 0;

  log(`🚀 启动预约`);

  while (running && !success && !stopManual) {
    count++;
    fetch("/wjx/zxyy/wdyy/apply", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", "X-Requested-With": "XMLHttpRequest" },
      credentials: "include",
      body: `zxxx=${zxxx}&sjhm=${sjhm}&pid=${pid}&.me=${me}`
    }).then(res => res.text()).then(text => {
      if (!running || success || stopManual) return;
      let resData;
      try { resData = JSON.parse(text); } catch (e) {}
      
      if (resData?.code === 0 || resData?.success) {
        success = true; running = false;
        log(`🎉 第${count}次 | 预约成功！`);
        alert("🎉 预约成功！");
        return;
      }
      log(`第${count}次 | 失败`);
    }).catch(() => log(`第${count}次 | 请求异常`));

    await new Promise(r => setTimeout(r, delay));
  }
}

// ========== 按钮事件绑定 ==========
function bindEvents() {
  document.getElementById('btn-refresh').onclick = () => { running=false; stopManual=true; loadList(); };
  document.getElementById('btn-start').onclick = startTask;
  document.getElementById('btn-stop').onclick = () => { running=false; stopManual=true; log("🛑 已停止"); };
}

// ========== 初始化 ==========
window.onload = async () => {
  createPanel();
  await loadList();
  bindEvents();
};
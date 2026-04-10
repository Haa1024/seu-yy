// 自动加载已保存参数
document.addEventListener('DOMContentLoaded', () => {
  chrome.storage.local.get(['sjhm', 'delay'], (res) => {
    if (res.sjhm) document.getElementById('sjhm').value = res.sjhm;
    if (res.delay) document.getElementById('delay').value = res.delay;
  });
});

// 保存参数
document.getElementById('save').addEventListener('click', () => {
  const sjhm = document.getElementById('sjhm').value.trim();
  const delay = document.getElementById('delay').value.trim();

  if (!sjhm || !delay) {
    alert('请填写全部参数！');
    return;
  }

  chrome.storage.local.set({ sjhm, delay }, () => {
    alert('参数保存成功！');
  });
});
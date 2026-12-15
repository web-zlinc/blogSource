/**
 * 「墨与朱」交互脚本
 * 1. 侧边栏折叠 / 展开（状态持久化）
 * 2. 文章全屏阅读模式（按钮切换 + Esc 退出）
 * 3. 全屏阅读时的阅读进度条
 */
(function () {
  var doc = document.documentElement;
  var STORE_KEY = 'yilia-sidebar-collapsed';

  function ready(fn) {
    if (document.readyState !== 'loading') {
      fn();
    } else {
      document.addEventListener('DOMContentLoaded', fn);
    }
  }

  function readStore() {
    try {
      return window.localStorage.getItem(STORE_KEY) === '1';
    } catch (e) {
      return false;
    }
  }

  function writeStore(collapsed) {
    try {
      window.localStorage.setItem(STORE_KEY, collapsed ? '1' : '0');
    } catch (e) {}
  }

  ready(function () {
    /* ---------- 侧边栏折叠 ---------- */
    var navToggles = document.querySelectorAll('[data-nav-toggle]');

    if (readStore()) {
      doc.classList.add('nav-collapsed');
    }

    Array.prototype.forEach.call(navToggles, function (btn) {
      btn.setAttribute('aria-expanded', String(!doc.classList.contains('nav-collapsed')));
      btn.addEventListener('click', function () {
        var collapsed = !doc.classList.contains('nav-collapsed');
        doc.classList.toggle('nav-collapsed', collapsed);
        writeStore(collapsed);
        Array.prototype.forEach.call(navToggles, function (b) {
          b.setAttribute('aria-expanded', String(!collapsed));
        });
      });
    });

    /* ---------- 全屏阅读 ---------- */
    var readBtn = document.querySelector('[data-read-toggle]');
    var readLabel = readBtn ? readBtn.querySelector('.btn-readmode__text') : null;
    var entry = document.querySelector('.article-entry');
    var progressBar = document.querySelector('.read-progress span');

    function updateProgress() {
      if (!progressBar || !entry || !doc.classList.contains('read-mode')) return;
      var rect = entry.getBoundingClientRect();
      var viewport = window.innerHeight;
      var total = rect.height - viewport + 160;
      var passed = -rect.top + 120;
      var percent = total > 0 ? (passed / total) * 100 : 0;
      percent = Math.min(100, Math.max(0, percent));
      progressBar.style.width = percent + '%';
    }

    function setReadMode(on) {
      doc.classList.toggle('read-mode', on);
      if (readBtn) {
        readBtn.setAttribute('aria-pressed', String(on));
      }
      if (readLabel) {
        readLabel.textContent = on ? '退出全屏' : '全屏阅读';
      }
      document.body.style.overflow = '';
      updateProgress();
    }

    if (readBtn) {
      readBtn.addEventListener('click', function () {
        setReadMode(!doc.classList.contains('read-mode'));
      });

      document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape' && doc.classList.contains('read-mode')) {
          setReadMode(false);
        }
      });

      window.addEventListener('scroll', updateProgress, { passive: true });
      window.addEventListener('resize', updateProgress);
      // 主题把滚动容器设成了 #container，用捕获阶段监听所有滚动
      document.addEventListener('scroll', updateProgress, true);
    }
  });
})();

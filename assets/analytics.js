/* 访问统计：GoatCounter（隐私友好 / 无 Cookie）；未配置时静默无请求。 */
(function () {
  'use strict';
  var cfg = window.SITE_CONFIG || {};
  if (!cfg.goatcounter) return;
  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://gc.zgo.at/count.js';
  s.setAttribute('data-goatcounter', cfg.goatcounter);
  document.head.appendChild(s);
})();

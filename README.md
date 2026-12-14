# CCD LAB

[![CI](https://github.com/xdwty520-collab/xdw/actions/workflows/ci.yml/badge.svg)](https://github.com/xdwty520-collab/xdw/actions/workflows/ci.yml)

> 2000 年代日系便携 CCD 卡片数码相机风格的**纯前端照片滤镜**。
> 拖入一张照片，就能"冲洗"出机身闪光灯直打、彩色颗粒噪点、偏冷偏青的直出 JPEG 质感 —— 全部在浏览器本地完成，照片不会上传。

![CCD LAB 界面](assets/screenshot.jpg)

## 功能

| 功能 | 说明 |
|---|---|
| 🎞 **4 组胶片预设** | 日系白昼 / 黄昏暖光 / 室内闪光 / 夜景闪光，一键切换 |
| 🎛 **6 项参数微调** | 曝光、颗粒、冷调、暗角、柔化、对比，实时预览 |
| 🖱 **拖拽 / 粘贴 / 选择** | 支持拖图进画面、⌘V 粘贴、点按钮选文件 |
| ⚖️ **前后对比** | 拖动中线，左边原图右边成片，直观对比 |
| 💾 **下载 JPG** | 一键导出成片（JPEG，0.9 质量）|
| 📸 **内置示例照片** | 没有素材也能立刻体验 |
| 🔒 **完全本地** | 无后端、无依赖、无追踪，照片不离开浏览器 |

## 快速开始

### 方式一：本地起个静态服务器（推荐）

```bash
cd xdw
python3 -m http.server 8080
# 浏览器打开 http://localhost:8080/
```

> 为什么不能直接双击 `index.html`？浏览器会把 `file://` 下的图片视为跨域，Canvas 读取像素会被拦截。用任意静态服务器即可，或直接部署到 GitHub Pages。

### 方式二：GitHub Pages

仓库 Settings → Pages → Source 选 `main` 分支根目录 → 保存后访问：

```
https://xdwty520-collab.github.io/xdw/
```

## 使用

1. **载入照片**：拖入画面 / ⌘V 粘贴 / 点「载入照片」，或点「示例照片」。
2. **选预设**：四组预设对应不同光线条件，点一下就换风格。
3. **微调参数**：滑杆拖动实时生效；拖动画面中线对比原图。
4. **下载**：点「下载 JPG」保存成片。

## 实现细节

全部为原生 **Canvas 2D**，零第三方依赖，单文件 `assets/app.js`（约 12 KB）：

| 步骤 | 处理 |
|---|---|
| 1. 缩放 | 图片等比缩放到最长边 1600px，写入离屏 Canvas |
| 2. 逐像素调色 | 曝光增益 → 冷暖偏移 → 对比 S 曲线 → 阴影抬黑（CCD 灰雾感）|
| 3. 颗粒 | 按亮度加权叠加彩色噪点，暗部更明显 |
| 4. 暗角 | 径向衰减 |
| 5. 高光泛光 | 模糊高光层以 `screen` 混合，模拟机身闪光灯溢光 |
| 6. 柔化 + 降饱和 | 轻微模糊与降低饱和度，接近低像素直出的"软"质感 |

预设参数（`app.js` 顶部 `PRESETS`）：

```js
day:    { exposure: 0.06, grain: 0.35, cool: 0.50, vignette: 0.20, soften: 0.20, contrast: -0.05 }
dusk:   { exposure: 0.02, grain: 0.45, cool: 0.20, vignette: 0.35, soften: 0.25, contrast: 0.06 }
indoor: { exposure: 0.16, grain: 0.50, cool: 0.55, vignette: 0.40, soften: 0.15, contrast: 0.10 }
night:  { exposure: 0.26, grain: 0.68, cool: 0.62, vignette: 0.55, soften: 0.12, contrast: 0.22 }
```

## 项目结构

```
xdw/
├── index.html              # 页面结构
├── assets/
│   ├── style.css           # 深房/暗室风格 UI
│   ├── app.js              # Canvas 滤镜管线 + 交互
│   ├── sample-street.jpg   # 内置示例照片
│   └── screenshot.jpg      # README 截图
├── LICENSE                 # MIT
└── README.md
```

## 浏览器兼容

Chrome / Edge / Safari / Firefox 最新版均可（依赖 Canvas 2D 与 CSS `clip-path`，不支持 IE）。

## Roadmap

- [ ] 更多预设（LOMO / 负片 / 黑白 CCD）
- [ ] 批量处理多张照片
- [ ] 导出前可选输出分辨率
- [ ] 可保存/分享自定义参数

## License

[MIT](LICENSE) © 2026 xdwty520-collab

## 访问统计

已启用 [GoatCounter](https://www.goatcounter.com/)（隐私友好、无 Cookie、免费）：

| 项目 | 值 |
|---|---|
| 统计后台 | https://xdwty520.goatcounter.com/ |
| 计数端点 | `https://xdwty520.goatcounter.com/count` |
| 配置文件 | `assets/config.js`（已填好；清空字段即可停用）|

> 仅上报匿名访问路径，不采集个人数据、不使用 Cookie。

![访问统计徽章](https://hits.sh/github.com/xdwty520-collab/xdw.svg)


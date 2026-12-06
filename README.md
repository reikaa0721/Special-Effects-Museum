# 特效博物馆 · Special Effects Museum

《特效博物馆》是一座可以操控的数字展厅。20 件作品通过浏览器实时绘制，涵盖粒子系统、光学、隐式曲面和分形。每件作品开放两个专属参数与时间倍率，展品地址可通过 URL 片段分享。

## 运行

需要 Node.js 20.0 或更新版本。网站本身使用原生 ES 模块，运行时无第三方 JavaScript 依赖。

```sh
npm start
```

打开 `http://localhost:3000/`。鼠标悬停或触摸拖动可影响画面，竖向手势可滚动页面。在展品区域中，左右方向键切换展品，原生全屏不可用时使用页面全屏。系统设置为减少动态效果时，展品初始暂停，仍可更改参数。可在网址后加入 `?renderer=canvas` 查看 Canvas 2D 实时降级效果。

## 展品

| # | 作品 | 核心算法 |
| --- | --- | --- |
| 01 | Event Horizon | 顶点着色器生成受扰动的三维环面粒子，叠加星场与轨道 |
| 02 | Aurora Veil | 多层弯曲带、各向异性亮纹与指数衰减 |
| 03 | Chromatic Prism | 线段距离场、三角棱镜与分色光束 |
| 04 | Caustic Basin | 扭曲周期波纹的近似焦散 |
| 05 | Double Source | 两个同频径向波源的相位叠加 |
| 06 | Ink in Suspension | 分形噪声驱动的解析域形变 |
| 07 | Living Cells | 九邻域动态 Voronoi 膜 |
| 08 | Magnetic Meridian | 双极角场生成等值线 |
| 09 | Tidal Surface | 透视投影的波面网格 |
| 10 | Electrical Storm | 噪声分支与路径距离发光 |
| 11 | Moiré Plates | 旋转光栅的频率混叠 |
| 12 | One-Sided Ribbon | 三维 Möbius 带参数化 |
| 13 | Paper Polyhedron | 截角八面体的有符号距离场步进 |
| 14 | Ferrofluid | 隐式液滴等值面与有限差分法线 |
| 15 | Harmonic Traces | 三维 Lissajous 参数曲线 |
| 16 | Crystal Section | Voronoi 晶面与高光 |
| 17 | Julia Garden | 复数二次映射与平滑逃逸计数 |
| 18 | Mandelbrot Atlas | Mandelbrot 逃逸时间与对数缩放 |
| 19 | Obsidian Kaleidoscope | 极坐标镜像与递归折叠 |
| 20 | Atlas of Eddies | 多级分形域扭曲与等高线 |

## 渲染与性能

- WebGL2 使用单个画布。每帧用一个全屏三角形绘制片元效果，三件三维作品额外绘制一个 GPU 粒子通道。通过 `gl_VertexID` 生成三角形和粒子，无需逐帧上传顶点或纹理。
- 着色器按展品编译，最多缓存六个片元程序和一个粒子程序。禁用深度、模板、多重采样和绘图缓冲保留。自适应画质限制渲染像素，监测慢帧并降低分辨率，连续稳定后小幅恢复。移动端与软件渲染使用更低的起始预算。
- Canvas 2D 提供全部 20 件作品的实时版本，采用适合 CPU 的简化算法。WebGL2 初始化失败或上下文丢失时自动切换，不丢失当前展品和参数。
- 画布离开屏幕或页面退到后台时停止循环。暂停后只在参数、尺寸或指针状态改变时重绘。图形由程序即时生成。字体随站点自托管，使用 SIL OFL 授权，授权文本在 `public/assets/`。
- `public/` 可直接发布至静态托管。Vercel 配置设定此输出目录，无构建命令、函数、数据库或付费服务。

## 浏览器验证

```sh
npm ci
npx playwright install chromium
npm test
```

首次运行测试前另开终端执行 `npm start`。已有 Chromium 时可用 `CHROMIUM_PATH` 指定。用 `SOFTWARE_GL=1` 启用 SwiftShader。测试程序逐个截图验证两种渲染后端，并检查鼠标、触摸、全屏、暂停、重置、筛选、键盘调整、网址导航、画质切换和上下文丢失。报告和截图写入 `test-results/`。可用 `BASE_URL` 指向生产站点，用 `SMOKE=1` 只执行交互和兼容性测试。

### 已验证的生产版本

[公开站点](https://special-effects-museum.vercel.app/)部署在 Vercel Hobby，发布源为 [`a04e1c4`](https://github.com/reikaa0721/Special-Effects-Museum/commit/a04e1c4ac40f63286d10503717935a9de398cfad)。生产域名与 13 个静态文件均返回 HTTP 200，响应内容与该提交逐字节一致。生产浏览器交互测试通过。

本地 Chromium 156 验证了 WebGL2 和 Canvas 2D 各 20 件展品，并检查了截图。生产布局在 320、390、768、1024、1440、1920 CSS px 六档宽度均无横向溢出，模拟原生全屏不可用时，触摸进入和退出页面全屏均通过。

下面是在云端 Chromium 156、ANGLE SwiftShader 软件渲染和 Adaptive 模式下，等待 6.5 秒后采集约 2.4 秒的 `requestAnimationFrame` 结果。移动端为触屏视口模拟。数据不代表真机 GPU、Safari 或 iOS 表现。

| 场景 | 浏览器视口 | 采样结束画布 | 平均 FPS | P95 帧间隔 |
| --- | --- | --- | --- | --- |
| Event Horizon · 桌面 | 1440 × 960 | 304 × 138 | 34 | 50.0 ms |
| Mandelbrot Atlas · 桌面 | 1440 × 960 | 304 × 138 | 31 | 66.7 ms |
| Event Horizon · 移动模拟 | 390 × 844 | 220 × 189 | 40 | 50.0 ms |

经过软件渲染预算调整，桌面 Event Horizon 在同一环境的平均值从 23 FPS 升至 34 FPS。采样期间画质策略以降低画布分辨率和粒子数量换取帧率。

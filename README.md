# 粉色星河圣诞树 · 粉色极光雪景

点击「开启圣诞之旅」播放 30 秒动画。右上角可以开关音乐。画面定格后，星光继续闪烁，音乐轻声续播 6 秒并逐渐淡出，点击「再看一次」即可重播。建议使用支持 WebGL 2 的浏览器。

## 发布到 GitHub Pages

1. 打开 [仓库的 Pages 设置](https://github.com/zyhssjj/Merry-Chrismas/settings/pages)。
2. 在 Build and deployment 下，将 Source 设为 Deploy from a branch。
3. 在 Branch 下选择 `main` 和 `/ (root)`，点击 Save。
4. 等待 [Actions](https://github.com/zyhssjj/Merry-Chrismas/actions) 中的 Pages 部署完成，再打开 [圣诞网页](https://zyhssjj.github.io/Merry-Chrismas/)。后续推送到 main 将自动更新网站。

页面使用相对路径，无需构建。音乐采用提供的《The Way I Still Love You（治愈版）》36 秒节选。公开发布前请确认音乐的使用及传播授权。

## 本机预览

在项目根目录中运行 `python -m http.server 8080 --bind 127.0.0.1`，浏览器访问 `http://127.0.0.1:8080/?version=7`。直接双击 HTML 可能触发浏览器对本地模块的限制。

## 画面和声音

- 0–2 秒，六角星在远山前悬浮，树身尚未出现。
- 2–6 秒，六角星沿螺旋上升，银白光带和粉色星尘绘出树身。
- 6–9 秒，镜头进入树底中心，抬头 90°。
- 9–16 秒，镜头沿树的中轴穿过星尘与烟花。
- 16–21.678 秒，镜头回转拉远，最后的粒子向树尖汇聚。
- 第 21.678 秒，树顶和全树同步点亮，两侧烟花同时起爆。天空瞬间亮起，粉色极光掠过覆雪的山峰与松林。天空保留闪烁星尘，细雪持续飘落。
- 22–30 秒，星尘分批聚成「陈淑仪」，树顶持续发光。
- 30–36 秒，配乐降低到原增益的 38%，最后 4 秒平滑淡出。重播会立即重新开始。

## 文件说明

- `app.js` 管理相机、屏幕适配、播放与重播。画面跟随 Web Audio 时钟，切到后台时同步暂停。
- `stardust.js` 绘制树身、螺旋光带、六角星、星尘、烟花和粒子文字。`IMPACT` 指定点亮时刻。
- `landscape.js` 配合 `assets/nocturne.webp` 和 `assets/winter.webp` 绘制夜空、极光、远山和草地，叠加多层辉光。
- `assets/music.mp3` 为配乐，`assets/music-cue.json` 分别记录音频强拍与画面亮灯时间。
- `assets/three.module.js` 和 `assets/name-font.ttf` 分别提供 Three.js 与名字所用的字体子集，许可文件随附。


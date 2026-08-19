# Ria 截图记账 V1

一个适合 iPhone 的轻量 PWA 原型：

- 选择微信 / 支付宝付款截图
- 浏览器内 OCR 识别金额、商户、日期
- 自动猜分类，可手动改
- 多图批量导入
- SHA-256 去重，避免重复记账
- 本月支出 / 笔数
- 本机 localStorage 保存
- CSV 导出
- 可添加到 iPhone 主屏幕，像 App 一样打开

## 隐私
截图 OCR 在浏览器端进行；本项目自身没有后端，不会把截图上传到本应用服务器。
首次 OCR 需要联网加载 Tesseract.js 及中文/英文 OCR 模型，因此严格离线前请先成功识别过一次。

## Windows 本地预览
1. 解压。
2. 在文件夹里打开终端。
3. 如果已装 Python：
   `python -m http.server 8080`
4. 浏览器打开：
   `http://localhost:8080`

> 不建议直接双击 index.html，因为 Service Worker 和部分浏览器功能需要 http/https。

## 发布到 GitHub Pages
1. 登录 GitHub，新建一个 repository，比如 `ria-receipt-book`。
2. 把本文件夹内所有文件上传到仓库根目录。
3. 进入仓库 `Settings` → `Pages`。
4. `Build and deployment` → `Source` 选 `Deploy from a branch`。
5. Branch 选 `main`，folder 选 `/(root)`，保存。
6. 等 GitHub 给出 Pages 地址。

## iPhone 安装
1. 用 Safari 打开 GitHub Pages 地址。
2. 点 Safari 分享按钮。
3. 选择“添加到主屏幕”。
4. 开启/保持“作为网页 App 打开”（若系统显示该选项），点“添加”。
5. 主屏幕会出现“截图记账”。

## V1 已知限制
- OCR 规则是通用猜测，遇到新版微信/支付宝界面可能会认错。
- 浏览器 PWA 无法在你“刚截图时”后台自动偷读照片；仍需要你打开 App 选择截图。
- 数据主要保存在当前 iPhone/Safari 本地，清 Safari 网站数据可能导致账本被清除，所以建议定期导出 CSV。
- 这是验证体验的 V1，不是 App Store 原生版本。

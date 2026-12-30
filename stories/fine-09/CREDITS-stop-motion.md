# 定格動畫署名

- 故事：〈摩西為人柔細周到〉（fine-09，第 69 天）
- 動畫引擎與方法：lemo-animi by Lemomo（CC BY-NC）
- 旁白：既有台灣國語旁白（audio/vo_full.wav，未重錄），外掛軟字幕（.srt／.zh-TW.vtt／.zh-Hans.vtt／.en.vtt）依 cues.json 字幕原文製作（已統一為台灣福音書房用字）
- 背景與道具素材：bg_raw 原圖保留不動，8 張經紅線清理輸出至 bg_clean（film/tools/bgclean.py，修補位置記錄於 film/src/bgclean_spec.json）。bg_01 十字窗格抹成素面暗窗；bg_02 窗戶十字窗櫺移除；bg_03 小島上帶十字尖塔的教堂移除（保留前景棕櫚）；bg_04 牆上十字浮雕、帶十字的彩繪玻璃拱門及其水面倒影移除；bg_05 書卷文字柔化；bg_06 山丘上帶十字的小神龕移除；bg_07 木十字架與墓碑移除。合成使用 bg_06 曠野（三次）、bg_01 尼羅河邊小屋、bg_02 家中、bg_04 王宮庭院、bg_07 牧場（三次）、bg_03 河邊蘆葦（兩次），以及 bg_05 王宮書房、bg_08 曠野帳棚無人物插入鏡頭
- 角色精靈表：少年摩西、父親（灰髮長者）、母親、小羊；成年摩西沿用 broad-12 族長精靈，原為棕色長髮鬍鬚、長袍藍披帶，易被誤讀為耶穌造型，已將頭髮鬍鬚改為灰白、藍披帶改為土褐色（film/tools/greyhair.py，只改工作副本，原圖備份於 film/src/rgba_before_grey），並避用舉手姿勢
- 配樂與擬音：原創合成（輕柔配樂、環境聲、擬音）
- 分鏡、合成與混音：依 lemo-animi 流程完成（film/storyboard.json 驅動），輸出無字幕乾淨母片
- 規格：1920×1080、24 fps、49.542 秒、H.264 High / AAC LC 48 kHz 立體聲、-14.0 LUFS（True Peak -1.8 dBFS）
- 狀態：本機預覽，尚未上線

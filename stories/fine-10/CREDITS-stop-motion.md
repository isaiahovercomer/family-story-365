# 定格動畫署名

- 故事：〈跪聽孩子哭聲〉（fine-10，第 70 天）
- 動畫引擎與方法：lemo-animi by Lemomo（CC BY-NC）
- 旁白：既有台灣國語旁白（audio/vo_full.wav，未重錄），外掛軟字幕（.srt／.zh-TW.vtt／.zh-Hans.vtt／.en.vtt）依 cues.json 字幕原文製作（已統一為台灣福音書房用字）
- 背景與道具素材：bg_raw 原圖保留不動，8 張經紅線清理輸出至 bg_clean（film/tools/bgclean.py，修補位置記錄於 film/src/bgclean_spec.json）。bg_01 移除柱頂小十字與偶像狀動物雕像、刻字墓碑狀石板，曬架柱頭修短避免十字交叉；bg_05 沙丘上持杖長袍小人偶移除；bg_06 岩壁上 T 形木條移除；bg_08 遠方尖塔移除。合成使用 bg_02 大沙漠（三次）、bg_01 帳棚營地（兩次）、bg_05 午後沙丘（兩次）、bg_06 岩石凹地（兩次）、bg_08 傍晚營地，以及 bg_03 小腳印、bg_04 掉落的小袋、bg_07 岩蔭下的杯子與布巾無人物插入鏡頭
- 角色精靈表：母親（含跪姿）、孩子（縮小）、搜尋的族人（鏡像），三者沿用同一套 diligent-04 精靈
- 配樂與擬音：原創合成（輕柔配樂、環境聲、擬音）
- 分鏡、合成與混音：依 lemo-animi 流程完成（film/storyboard.json 驅動），輸出無字幕乾淨母片
- 規格：1920×1080、24 fps、53.250 秒、H.264 High / AAC LC 48 kHz 立體聲、-13.9 LUFS（True Peak -1.8 dBFS）
- 狀態：本機預覽，尚未上線

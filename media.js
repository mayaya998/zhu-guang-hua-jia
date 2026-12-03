// 素材入口。整段视频换版时改 video 路径；剪辑有改动时同步更新本段字幕秒数。
window.FILM_MEDIA = {
  "cover": "assets/cover.jpg",
  "onlineMusic": { "songId": "3428692348" },
  "storyImages": {
    "shenmo": "assets/story/shenmo.jpg", "linwan": "assets/story/linwan.jpg", "anan": "assets/story/anan.jpg",
    "studio": "assets/story/studio.jpg", "hall": "assets/story/hall.jpg", "digital": "assets/story/digital.jpg",
    "memory": "assets/story/memory.jpg", "city": "assets/story/city.jpg", "blank": "assets/story/blank.jpg",
    "remember": "assets/story/remember.jpg", "paper": "assets/story/paper.jpg", "last-stroke": "assets/story/last-stroke.jpg"
  },
  "appearance": {
    "backgroundImage": "assets/starlight-home.jpg",
    "motion": { "parallax": 1, "inkTrail": true },
    "brushCursor": { "image": "assets/brush-cursor.png", "hotspot": [3, 3] },
    "palette": {
      "image": "assets/porcelain-palette.webp",
      "wells": [[40.5, 19], [65, 25.5], [84.5, 38]]
    },
    "galleryWall": "assets/gallery-wall.jpg",
    "galleryStudy": "assets/snow-study.jpg"
  },
  "choiceFrames": {
    "n1": "assets/n1.jpg",
    "n4": "assets/n4.jpg"
  },
  "galleryByRoute": {},
  "segments": {
    "opening": {
      "video": "media/opening.mp4",
      "duration": 101.0,
      "subtitles": "media/opening.vtt",
      "captions": [
        {
          "start": 22.3,
          "end": 27.74,
          "text": "沈墨：画了一辈子，就是想留下一点真的东西……"
        },
        {
          "start": 54.3,
          "end": 55.98,
          "text": "林晚：沈老，你听我说——"
        },
        {
          "start": 61.3,
          "end": 65.3,
          "text": "林晚：AI现在十秒出一幅画，风格锁死，以假乱真。"
        },
        {
          "start": 69.0,
          "end": 74.28,
          "text": "林晚：有人出高价，想请你的名字挂一套AI加名画系列。"
        },
        {
          "start": 74.6,
          "end": 76.04,
          "text": "林晚：机会就这一次。"
        }
      ]
    },
    "2a": {
      "video": "media/2a.mp4",
      "duration": 32.0,
      "subtitles": "media/2a.vtt",
      "captions": [
        {
          "start": 10.3,
          "end": 14.82,
          "text": "沈墨：是我老了，还是时代变了。"
        },
        {
          "start": 21.3,
          "end": 24.88,
          "text": "沈墨：那年，她站在我的画前。"
        }
      ]
    },
    "2b": {
      "video": "media/2b.mp4",
      "duration": 34.0,
      "subtitles": "media/2b.vtt",
      "captions": [
        {
          "start": 12.3,
          "end": 16.82,
          "text": "沈墨：它是完美的。可我不认识它。"
        },
        {
          "start": 19.3,
          "end": 22.88,
          "text": "阿南：沈老师，爆了！大家说大师也上道了！"
        }
      ]
    },
    "2c": {
      "video": "media/2c.mp4",
      "duration": 35.0,
      "subtitles": "media/2c.vtt",
      "captions": [
        {
          "start": 12.3,
          "end": 15.97,
          "text": "沈墨：我到底在怕什么？"
        },
        {
          "start": 23.3,
          "end": 28.76,
          "text": "沈墨：有一天我要把那片雪林画完，给她看。"
        }
      ]
    },
    "gallery": {
      "video": "media/gallery.mp4",
      "duration": 70.0,
      "subtitles": "media/gallery.vtt",
      "captions": [
        {
          "start": 9.3,
          "end": 13.46,
          "text": "年轻观众：这雪画得真……不过现在AI三秒就能出。"
        },
        {
          "start": 23.3,
          "end": 25.78,
          "text": "林晚：他的时代，其实已经过去了。"
        },
        {
          "start": 37.3,
          "end": 45.7,
          "text": "沈墨：原来我一直没画完的，其实是我自己。"
        }
      ]
    },
    "5A": {
      "video": "media/5A.mp4",
      "duration": 40.0,
      "subtitles": "media/5A.vtt",
      "captions": [
        {
          "start": 17.3,
          "end": 21.57,
          "text": "沈墨：这最后一笔，我不敢画了。"
        },
        {
          "start": 36,
          "end": 40.0,
          "text": "很多年后，有人在一间拆迁的老宅里，发现了一幅右下角空白的画。\n没有人知道，它想要完成一个什么样的冬天。",
          "kind": "story"
        }
      ],
      "endText": "很多年后，有人在一间拆迁的老宅里，发现了一幅右下角空白的画。\n没有人知道，它想要完成一个什么样的冬天。"
    },
    "5B": {
      "video": "media/5B.mp4",
      "duration": 36.0,
      "subtitles": "media/5B.vtt",
      "captions": [
        {
          "start": 12.3,
          "end": 15.71,
          "text": "沈墨：它比我还像我。"
        },
        {
          "start": 33,
          "end": 36.0,
          "text": "他成了自己最厌恶的那种画。\n好在，它很“成功”。",
          "kind": "story"
        }
      ],
      "endText": "他成了自己最厌恶的那种画。\n好在，它很“成功”。"
    },
    "5C": {
      "video": "media/5C.mp4",
      "duration": 46.0,
      "subtitles": "media/5C.vtt",
      "captions": [
        {
          "start": 8.3,
          "end": 13.68,
          "text": "沈墨：你要自成一个世界，那我把我的世界，盖上去。"
        },
        {
          "start": 42,
          "end": 46.0,
          "text": "时代可以替换画笔，\n却替换不了那只握着画笔的手。",
          "kind": "story"
        }
      ],
      "endText": "时代可以替换画笔，\n却替换不了那只握着画笔的手。"
    }
  }
};

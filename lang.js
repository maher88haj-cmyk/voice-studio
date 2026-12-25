'use strict';
// Arabic / English. The program is written in Arabic; in English mode every shown text is swapped using this list.
// One line per text: Arabic|English. {0} is a part that changes. Names of songs, tracks and lyrics are never touched.
const LANG_LIST = `
البرنامج|Program
موجة الأغنيتين، والخط الأحمر مكان التشغيل|Waves of both songs; the red line is the play position
النقل بين A و B|Fade between A and B
اختر المايك|Choose a mic
مستوى المايك|Mic level
وش أسجّل|What to record
صورتك والموجة الصوتية حولها|Your photo with the sound wave around it
شكل الموجة|Wave style
مؤشر صوتك على السلم أثناء التسجيل|Your voice on the scale while recording
اختر مايك التسجيل|Choose the recording mic
قوة الصوت|Loudness
نوع الملف|File type
كلمات الأغنية|Lyrics
نوتات اللحن. اضغط على نوتة لتعديلها|Melody notes. Tap a note to edit it
السلم الموسيقي ومؤشر صوتك|The scale and your voice marker
الطبقة|Pitch
صوت التانبورا|Tanpura volume
تشغيل|Play
ارجع للبداية|Back to start
الموضع|Position
سجّل صوتك|Record your voice
الأقسام|Sections
إغلاق|Close
اسم أغنية أو فنان|Song or artist
ابحث عن أغنية|Search for a song
رابط الأغنية|Song link
اسم الإذاعة|Station name
ابحث عن إذاعة|Search for a station
الدولة|Country
قوة الحركة|Movement strength
سرعة الدوران|Spin speed
حجم الصورة|Photo size
استوديو الصوت|Voice Studio
دي جي مهيار|DJ Mahyar
ستيديو مهيار|Studio Mahyar
دي جي {0}|DJ {0}
ستيديو {0}|Studio {0}
أهلاً {0}|Hi {0}
افتحه في موقعه|Open on its site
وقّف|Stop
الصوت|Volume
المكسر|Mixer
لوب|Loop
مؤثرات|Effects
أصوات|Pads
مايك وتسجيل|Mic & Rec
اضغط رقم عشان يكرر هذا العدد من الدقات. وتحته ٤ علامات: أول ضغطة تحفظ المكان، والثانية ترجعك له.|Tap a number to loop that many beats. Below are 4 markers: the first tap saves the spot, the next one takes you back to it.
وضع مسح العلامات|Clear markers mode
غيّر الأصوات|Change sounds
مستواها|Volume
افتح المايك|Turn mic on
صوتك|Voice
ترديد|Echo
صدى|Reverb
وطّي الأغنية لحالها لما أتكلم|Lower the song when I talk
التسجيل|Recording
المكس كامل مع صوتي|Full mix with my voice
صوتي لحاله|My voice only
الاثنين في ملفين|Both, in two files
ابدأ التسجيل|Start recording
أغانيك|Your songs
أغاني من النت|Online songs
أضف أغاني|Add songs
أضف أغاني من جهازك أو من النت. البرنامج يحسب سرعة كل أغنية ومفتاحها، ويقدر يشغّلها ورا بعض بدون قطع.|Add songs from your device or from the internet. The program finds each song's speed and key, and can play them one after another without a gap.
مدة الدمج|Blend time
٤ ثواني|4 seconds
٨ ثواني|8 seconds
١٦ ثانية|16 seconds
كرّر القائمة|Repeat the list
سجّل أو شغّل أغنية، والموجة تتحرك مع الصوت.|Record or play a song and the wave moves with the sound.
غيّر الصورة والألوان|Change photo and colors
ثبّت التطبيق|Install the app
غنّ أغنية|Sing a song
ارفعها وشيل صوت المغني|Upload it and remove the singer
لحّن أغنيتك|Compose your song
دندن، والبرنامج يعزف|Hum and the program plays
تمرّن على السلم|Practice the scale
شوف وين صوتك من النوتة|See how close you are to the note
أغاني مجانية، وراديو، ويوتيوب|Free songs, radio and YouTube
مشاريعي|My projects
مشروع جديد|New project
الاستوديو|Studio
تراجع|Undo
أضف أغنية|Add a song
أضف صوت|Add a sound
أضف غناء مسجّل|Add recorded vocals
ما فيه مسارات للحين|No tracks yet
كل صوت تضيفه يطلع هنا في مسار لحاله: صوتك، والأغنية، والإيقاع. تتحكم في كل واحد بنفسك.|Every sound you add gets its own track here: your voice, the song, the beat. You control each one.
جرّب بصوت تجريبي|Try a demo voice
صوت هادي|Soft
صوت متوازن|Balanced
صوت قوي|Loud
WAV أعلى جودة|WAV best quality
نزّل الأغنية|Download the song
الصق الكلمات هنا، وتطلع لك وأنت تسجّل وتنزل لحالها مع الأغنية.|Paste the lyrics here. They show while you record and scroll along with the song.
لحّن|Compose
السرعة|Speed
دق السرعة|Tap tempo
اللحن|Melody
الإيقاع|Beat
كبّوس|Beatbox
دندن اللحن|Hum the melody
غنّ اللحن بـ «لا لا» أو «ممم»، والبرنامج يطلّع النوتات والمقام.|Sing the melody with "la la" or "mmm" and the program finds the notes and the scale.
ابدأ الدندنة|Start humming
ارفع دندنة|Upload humming
خذها من آخر تسجيل|Use the last recording
أقرب المقامات والراغات لصوتك، اختر اللي يعجبك:|Closest maqams and ragas to your singing. Pick one you like:
المقام أو الراغ|Maqam or raga
الراغ أو المقام|Raga or maqam
النغمة الأساسية|Root note
ارفع النوتة|Note up
نزّلها|Note down
احذفها|Delete
اضبط النوتات على السرعة|Snap notes to the tempo
اختر الآلة، واضغط عليها تسمعها|Choose an instrument. Tap it to hear it
أضف اللحن للأغنية|Add melody to the song
الإيقاعات|Beats
اسمع الإيقاع|Hear the beat
أضف الإيقاع للأغنية|Add beat to the song
كبّوس بفمك|Beatbox with your mouth
سجّل إيقاع أو صوت بفمك، والبرنامج يكرره لحاله. سجّل واحد فوق الثاني لين تكمل الأغنية. البس سماعة عشان ما يدخل الصوت القديم في الجديد.|Record a beat or a sound with your mouth and the program loops it. Layer one on top of another until the song is complete. Wear headphones so the old sound doesn't get into the new one.
طول المقطع|Loop length
مازورة وحدة (٤ عدّات)|1 bar (4 beats)
مازورتين (٨ عدّات)|2 bars (8 beats)
٤ مازورات (١٦ عدّة)|4 bars (16 beats)
سجّل مقطع|Record a loop
حوّل آخر مقطع لطبول|Turn last loop into drums
تمرين|Practice
السلم الحي|Live scale
غنّ وشوف وين صوتك|Sing and see where your voice is
شغّل المايك وغنّ أي نوتة|Turn on the mic and sing any note
شغّل المايك|Turn mic on
الأخضر يعني أنت على النوتة صح.|Green means you are right on the note.
اضغط على أي نوتة تسمعها:|Tap any note to hear it:
المقام والطبقة|Scale and range
سا (النغمة الأساسية)|Sa (root note)
▶ تانبورا|▶ Tanpura
طبقة منخفضة (رجالي)|Low range
طبقة عالية|High range
أضف التانبورا للأغنية|Add tanpura to the song
تمارين|Exercises
التمرين|Exercise
السلم طالع ونازل|Scale up and down
ألنكار ٣ نوتات|Alankar, 3 notes
ألنكار ٤ نوتات|Alankar, 4 notes
بطيء|Slow
متوسط|Medium
سريع|Fast
الطريقة|Mode
يعزف وأنا أعيد|It plays, I repeat
أغني معه|I sing along
ابدأ التمرين|Start exercise
«أغني معه» يحتاج سماعة، وإلا المايك يسمع صوت البرنامج بدال صوتك.|"I sing along" needs headphones, otherwise the mic hears the program instead of you.
مدى صوتك|Your vocal range
يعرّفك على أوطى وأعلى نوتة تقدر عليها.|Finds the lowest and highest notes you can sing.
ابدأ الاختبار|Start the test
الأجهزة|Devices
المايك مقفول هنا|The mic is blocked here
افتح البرنامج من رابطك في Chrome عشان يشتغل المايك.|Open the program from your link in Chrome so the mic works.
المايك|Mic
اسمح للبرنامج بالمايك عشان يشوف المايكات الموصّلة بجوالك.|Allow the mic so the program can see the mics connected to your device.
اسمح بالمايك وافحص الأجهزة|Allow mic and check devices
السماعة|Headphones
سماعة بلوتوث|Bluetooth headset
لو سجّلت بمايك سماعة البلوتوث، الجوال يحوّلها لوضع المكالمات والصوت يخرب. خلّ البلوتوث للسماع بس، والبرنامج يسجّل من مايك الجوال. السماعة السلكية هي الأفضل.|If you record with a Bluetooth headset mic, the phone switches it to call mode and the sound gets worse. Use Bluetooth only for listening and record from the phone mic. Wired headphones are best.
اختبار التأخير|Delay test
البس السماعة اللي بتغني فيها. البرنامج يشغّل ٨ نقرات، وأنت صفّق مع كل نقرة. يحسب كم يتأخر جهازك ويعوّضه في كل تسجيل.|Wear the headphones you will sing with. The program plays 8 clicks; clap with each one. It measures your device's delay and corrects it in every recording.
عدّ ١، ٢، ٣، ٤ قبل ما يبدأ|Count 1, 2, 3, 4 before starting
شغّل نقرات السرعة وأنا أسجّل|Play the metronome while I record
أظهر السلم وأنا أسجّل|Show the scale while I record
نظّف وصحّح صوتي لحاله بعد كل تسجيل|Clean and tune my voice after each recording
عدّل التنظيف حسب نوع المايك|Adjust cleaning to the mic type
التسجيلات اللي ترفعها مسجّلة بـ|Recordings you upload were made with
مايك الجوال|Phone mic
سماعة سلكية|Wired headset
مايك USB خارجي|External USB mic
الرئيسية|Home
وش تسوي بالأغنية؟|What do you want to do with the song?
شيل صوت المغني|Remove the singer
يطلع مسارين: الموسيقى، وصوت المغني مكتوم|Gives two tracks: the music, and the singer's voice (muted)
افصلها ٤ أجزاء|Split into 4 parts
غناء، وطبول، وبيس، وباقي الآلات|Vocals, drums, bass and other instruments
خلّها زي ما هي|Keep it as it is
الأغنية كاملة في مسار واحد|The whole song on one track
تخفيف بسيط للمغني|Light singer reduction
بدون إنترنت وبدون تحميل، والنتيجة أضعف|No internet, no download, weaker result
جودة الفصل|Separation quality
عالية|High
أغاني مجانية|Free songs
يوتيوب|YouTube
راديو|Radio
ابحث|Search
١. افتح الموقع واختر أغنيتك.|1. Open the site and pick your song.
٢. اضغط «مشاركة» ثم «نسخ الرابط».|2. Tap "Share", then "Copy link".
٣. ارجع هنا وألصقه.|3. Come back here and paste it.
افتح يوتيوب|Open YouTube
افتح ساوندكلاود|Open SoundCloud
شغّل|Play
ألصق الرابط وشغّله|Paste link and play
تشتغل بمشغّل الموقع نفسه، وتقدر تغني فوقها وتشغّل الديكات معها. بس ما تنزل داخل الديك، وصوتها ما يدخل في التسجيل، لأن يوتيوب ما يسمح.|It plays in the site's own player. You can sing over it and use the decks with it, but it can't go into a deck and its sound isn't recorded, because YouTube doesn't allow it.
السعودية|Saudi Arabia
الإمارات|UAE
الكويت|Kuwait
قطر|Qatar
البحرين|Bahrain
عُمان|Oman
العراق|Iraq
اليمن|Yemen
مصر|Egypt
لبنان|Lebanon
سوريا|Syria
الأردن|Jordan
المغرب|Morocco
الهند|India
باكستان|Pakistan
تركيا|Turkey
كل الدول|All countries
اختر صوت|Choose a sound
سجّل بصوتك|Record your voice
رجّع الأصلي|Restore original
يكرر لين أضغط مرة ثانية|Loop until I tap again
الشكل|Look
اختر صورة|Choose a photo
رجّع الصورة الأصلية|Restore original photo
الاسم اللي يطلع تحت الصورة|Name shown under the photo
شكل الإطار|Frame shape
مربع|Square
دائري|Round
اللون|Color
كل شي محفوظ داخل جوالك بس.|Everything is saved only on this device.
اسم المشروع الحالي|Current project name
احفظ المشروع|Save project
هندي (راغات)|Indian (ragas)
يمن (Yaman)|Yaman
بهيرو (Bhairav)|Bhairav
بهيرفي (Bhairavi)|Bhairavi
كافي (Kafi)|Kafi
خماج (Khamaj)|Khamaj
ديس (Des)|Des
بيلاول (Bilawal)|Bilawal
آساوري / درباري|Asavari / Darbari
تودي (Todi)|Todi
بورفي (Purvi)|Purvi
مارْوا (Marwa)|Marwa
بوبالي (Bhupali)|Bhupali
دورغا (Durga)|Durga
مالكونس (Malkauns)|Malkauns
مقامات عربية|Arabic maqams
راست|Rast
بياتي|Bayati
حجاز|Hijaz
كرد|Kurd
عجم (ماجور)|Ajam (major)
نهاوند (مينور)|Nahawand (minor)
عام|General
كل النوتات (كروماتيك)|All notes (chromatic)
هندي|Indian
طبيعي|Natural
استوديو|Studio
مسرح|Stage
تنظيف بس|Clean only
مهيار|Mahyar
صار خطأ في المعالجة: {0}|Processing error: {0}
تلقائي|Auto
ما قدرت أقرأ الملف. جرّب ملف ثاني (MP3 أو M4A أو WAV أو MP4).|I couldn't read the file. Try another one (MP3, M4A, WAV or MP4).
■ وقّف التانبورا|■ Stop tanpura
تم توصيل: {0}|Connected: {0}
انفصل: {0}|Disconnected: {0}
هذي المايكات اللي لقيتها. «تلقائي» يختار الأفضل لحاله ويتجنب مايك البلوتوث.|These are the mics I found. "Auto" picks the best one and avoids Bluetooth mics.
البرنامج يختار الأفضل|The program picks the best one
مايك|Mic
المستخدم|In use
ما ننصح فيه|Not recommended
شغّل أي صوت (التانبورا مثلاً) وأقول لك كم تأخير السماعة.|Play any sound (the tanpura, for example) and I'll tell you the headphone delay.
تأخير الصوت في جهازك تقريباً {0} ms. {1}|Sound delay on your device is about {0} ms. {1}
هذا تأخير كبير، غالباً السماعة بلوتوث.|That is a big delay, probably a Bluetooth headset.
تأخير بسيط، غالباً سماعة سلكية أو سماعة الجوال.|A small delay, probably wired headphones or the device speaker.
المايك: {0}|Mic: {0}
المايك: يتحدد أول ما تسجّل|Mic: chosen when you first record
التأخير المحفوظ: {0} ms|Saved delay: {0} ms
ما سويت اختبار التأخير|Delay test not done
المايك مقفول هنا. افتح البرنامج من رابطك في Chrome.|The mic is blocked here. Open the program from your link in Chrome.
المايك يحتاج رابط آمن يبدأ بـ https.|The mic needs a secure link that starts with https.
رفضت إذن المايك. فعّله من القفل اللي جنب الرابط في المتصفح، وجرّب مرة ثانية.|Mic permission was refused. Turn it on from the lock next to the address in the browser and try again.
ما لقيت مايك في الجهاز.|No mic found on this device.
ما قدرت أشغّل المايك: {0}|I couldn't start the mic: {0}
ما قدرت أشغّل المايك.|I couldn't start the mic.
تنبيه: التسجيل الحين من مايك البلوتوث، والجودة بتنزل. اختر مايك الجوال من «الأجهزة».|Note: you are recording from the Bluetooth mic and quality will drop. Choose the phone mic in "Devices".
وقّف المايك|Stop mic
شغّل المايك وغنّ|Turn on the mic and sing
غنّ أو دندن نوتة|Sing or hum a note
على النوتة تمام|Right on the note
أعلى بـ {0} سنت، نزّل شوي|{0} cents high, go down a little
أوطى بـ {0} سنت، ارفع شوي|{0} cents low, go up a little
أفضل نتيجة لك هنا: {0}٪|Your best score here: {0}%
وقّف التمرين|Stop exercise
دقتك: {0}٪ — ممتاز|Accuracy: {0}% — excellent
دقتك: {0}٪ — زين، كمّل تمرين|Accuracy: {0}% — good, keep practicing
دقتك: {0}٪ — خذها أبطأ وركّز على Sa|Accuracy: {0}% — go slower and focus on Sa
صفّق مع كل نقرة…|Clap with each click…
ما سمعت التصفيق زين. صفّق أقوى وقريب من الجوال، وجرّب مرة ثانية.|I couldn't hear the claps well. Clap louder and closer to the device, then try again.
انحفظ. كل تسجيل مع اللحن بيتعوّض فيه هالتأخير لحاله.|Saved. This delay is now corrected in every recording.
ما قدرت أحمّل محوّل MP3. تأكد من الإنترنت.|I couldn't load the MP3 converter. Check your internet.
أحوّل لـ MP3… {0}٪|Converting to MP3… {0}%
أحوّل لـ MP3…|Converting to MP3…
ما قدرت أفتح الصورة. جرّب صورة JPG أو PNG.|I couldn't open the photo. Try a JPG or PNG.
عود|Oud
قانون|Qanun
ناي|Ney
كمان|Violin
سيتار|Sitar
هارمونيوم|Harmonium
بيانو|Piano
سنث ناعم|Soft synth
عربي وخليجي|Arabic & Khaliji
حديث|Modern
تين تال (١٦)|Teental (16)
كهروا (٨)|Keherwa (8)
دادرا (٦)|Dadra (6)
روباك (٧)|Rupak (7)
جهب تال (١٠)|Jhaptal (10)
تين تال|Teental
كهروا|Keherwa
دادرا|Dadra
روباك|Rupak
جهب تال|Jhaptal
سماعي ثقيل|Samai Thaqil
مقسوم|Maqsum
بلدي|Baladi
صعيدي|Saidi
ملفوف|Malfuf
أيوب|Ayyub
سماعي ثقيل (١٠)|Samai Thaqil (10)
خليجي|Khaliji
بوب|Pop
هيب هوب|Hip hop
تراب|Trap
هاوس|House
ريغيتون|Reggaeton
انضاف للأغنية. تلقاه في «الاستوديو».|Added to the song. Find it in "Studio".
ما سمعت لحن واضح. دندن أعلى وأطول شوي، وجرّب مرة ثانية.|I couldn't hear a clear melody. Hum louder and a bit longer, then try again.
طلّعت لحنك. اختر الآلة واسمعه.|I found your melody. Choose an instrument and listen.
ما لقيت نوتات واضحة. جرّب مقام ثاني أو دندن مرة ثانية.|No clear notes found. Try another scale or hum again.
أسمعك… دندن اللحن، واضغط الزر لما تخلص|Listening… hum the melody and tap the button when you finish
اضغط على نوتة في الرسم أول.|Tap a note in the chart first.
ما فيه نوتات. دندن اللحن أول.|There are no notes. Hum the melody first.
لحن {0}|{0} melody
وقّف الإيقاع|Stop the beat
إيقاع {0}|{0} beat
كبّوس {0}|Beatbox {0}
سجّل على العدّ. بيوقف لحاله بعد {0} عدّات|Record on the count. It stops by itself after {0} beats
انضاف «{0}» ويتكرر لحاله. سجّل واحد ثاني فوقه، أو عدّل عليه من «الاستوديو».|Added "{0}" and it loops by itself. Record another on top, or edit it in "Studio".
ما لقيت ضربات واضحة. سجّل ضربات أقوى مثل «بُم تس كا».|No clear hits found. Record stronger hits like "boom ts ka".
طبول من فمي|Drums from my mouth
حوّلت {0} ضربة لطبول. اكتم مسار الكبّوس لو تبي الطبول لحالها.|Turned {0} hits into drums. Mute the beatbox track if you want only the drums.
مساحة الجهاز ما كفّت.|Not enough space on the device.
هذا المتصفح قديم. حدّث Chrome وجرّب مرة ثانية.|This browser is old. Update Chrome and try again.
ما لقيت ملف الأغنية.|Song file not found.
أجهّز…|Loading…
حط أغنية في الديكين أول.|Load a song on both decks first.
اختر أغنية من القائمة أول.|Choose a song from the list first.
فيه أغنية ثانية تنفصل الحين.|Another song is being separated now.
تغيّرت الأغنية قبل ما يخلص الفصل.|The song changed before separation finished.
انفصل صوت المغني. شغّله أو اكتمه متى ما تبي.|The singer is separated. Turn the voice on or off any time.
فلانجر|Flanger
تقطيع|Gate
الأغنية كاملة، اضغط للتنقل|Whole song, tap to jump
أسطوانة {0}، حرّكها بإصبعك للسكراتش|Disc {0}, move it with your finger to scratch
تشغيل ديك {0}|Play deck {0}
سرعة ديك {0}|Deck {0} speed
اختر أغنية|Choose a song
كيو|Cue
سنك|Sync
طبقة −|Key −
طبقة +|Key +
حاد|High
وسط|Mid
بيس|Bass
فلتر|Filter
فرملة|Brake
القوة|Amount
شيل المغني|Remove singer
المغني|Singer
الموسيقى|Music
انحفظت نقطة البداية.|Start point saved.
لحظة…|One moment…
ديك B فاضي|Deck B is empty
ديك A فاضي|Deck A is empty
ارفعها في القائمة|Move up in the list
نزّلها في القائمة|Move down in the list
احذفها من القائمة|Remove from the list
من النت|Online
{0} ماجور|{0} major
{0} مينور|{0} minor
ماجور|major
مينور|minor
بانتظار التحليل…|Waiting for analysis…
أكيد؟|Sure?
مساحة الجهاز ما كفّت لإضافة الأغنية.|Not enough space on the device to add the song.
ما قدرت أقرأ: {0}. جرّب ملف MP3 أو M4A.|I couldn't read: {0}. Try an MP3 or M4A file.
الأغاني جاهزة.|Songs are ready.
وقّف المكس التلقائي|Stop auto mix
شغّلهم ورا بعض|Play them in a row
أمزج «{0}»…|Mixing in "{0}"…
بوق|Horn
صفارة|Whistle
زغروطة|Zaghrouta
تصفيق|Clap
كيك|Kick
دُم|Doum
تك|Tek
رول|Roll
سكراتش|Scratch
ليزر|Laser
صعود|Riser
انفجار|Boom
الزر: {0}|Pad: {0}
خلصت التعديل|Done editing
انحط الصوت على الزر.|Sound set on the pad.
صوتي|My voice
وقّف التسجيل|Stop recording
المايك: تلقائي|Mic: auto
مايك الجهاز|Device mic
انفصل المايك.|The mic was disconnected.
البس سماعة عشان ما يصير صفير.|Wear headphones to avoid feedback.
اقفل المايك|Turn mic off
مكس {0}|Mix {0}
صوتي {0}|My voice {0}
انحفظ التسجيل تحت.|Recording saved below.
التسجيل موجود بس ما انحفظ، المساحة ما كفّت. نزّله الحين.|The recording is here but wasn't saved, there isn't enough space. Download it now.
نزّل MP3|Download MP3
أضفه لـ ستيديو|Add to Studio
احذف|Delete
متأكد؟|Sure?
التسجيل طويل، فنزّلته بصيغته الأصلية.|The recording is long, so I downloaded it in its original format.
أحوّله MP3…|Converting to MP3…
تم. تلقاه في «التنزيلات».|Done. Find it in "Downloads".
ستيديو يقبل لين ٨ دقايق.|Studio accepts up to 8 minutes.
صوتي من الدي جي|My voice from DJ
انضاف في ستيديو.|Added to Studio.
تسجيل الدي جي لسه شغال.|The DJ recording is still running.
أحلّل الأغنية…|Analyzing the song…
أغيّر السرعة والطبقة…|Changing speed and pitch…
أغيّر السرعة والطبقة… {0}٪|Changing speed and pitch… {0}%
أسوي لك كورال…|Making your choir…
أشيل صوت المغني…|Removing the singer…
أشيل صوت المغني… {0}٪|Removing the singer… {0}%
أعزف اللحن…|Playing the melody…
أسمع دندنتك وأطلّع النوتات…|Listening to your humming and finding the notes…
أشيل ضربات الهوا…|Removing air pops…
أنظّف الضجيج والصدى…|Cleaning noise and echo…
أتتبّع النغمة…|Tracking the pitch…
أشيل النفَس…|Removing breaths…
أصحّح النشاز…|Fixing off notes…
أصفّي الصوت…|Polishing the voice…
ما قدرت أوصل للموقع. تأكد من النت وجرّب مرة ثانية.|I couldn't reach the site. Check your internet and try again.
اسمع|Listen
أوصّل…|Connecting…
هذي الإذاعة ما ترد الحين. جرّب غيرها.|This station isn't responding now. Try another one.
ما اشتغل: {0}|Didn't play: {0}
شغّال: {0}|Playing: {0}
صوت هذا المشغّل ما يدخل في تسجيل البرنامج ولا في الديكات.|This player's sound isn't recorded and can't go into the decks.
ساوندكلاود|SoundCloud
هذا رابط يوتيوب بدون فيديو. افتح الأغنية نفسها وانسخ رابطها.|This YouTube link has no video. Open the song itself and copy its link.
هذا رابط ساوندكلاود مختصر. افتحه في المتصفح، وانسخ الرابط الكامل من فوق.|This is a short SoundCloud link. Open it in the browser and copy the full link from the top.
هذا الموقع ما يشتغل من داخل البرنامج. ألصق رابط من يوتيوب أو ساوندكلاود.|This site can't play inside the program. Paste a YouTube or SoundCloud link.
ألصق رابط الأغنية أول.|Paste the song link first.
المتصفح ما سمح باللصق. اضغط مطوّل على الخانة واختر «لصق».|The browser didn't allow pasting. Press and hold the box and choose "Paste".
عربي|Arabic
بوليوود|Bollywood
حبيبي|Habibi
بنجابي|Punjabi
الأشهر|Popular
ريمكس عربي|Arabic remix
أفرو|Afro
أدوّر…|Searching…
ما لقيت شي بهذا الاسم. جرّب كلمة ثانية، أو شغّلها من يوتيوب.|Nothing found with that name. Try another word, or play it from YouTube.
حطها في الديك A|Load on deck A
حطها في الديك B|Load on deck B
أضفها لقائمة أغانيك|Add to your songs
غنّ عليها|Sing it
الأغنية طويلة|The song is too long
صاحبها ما سمح بتنزيلها|The owner didn't allow downloads
أجيب الأغنية…|Getting the song…
الديك مشغول. انتظر ثانية.|The deck is busy. Wait a second.
الديك {0} شغّال الحين. وقّفه أو اختر الثاني.|Deck {0} is playing. Stop it or choose the other one.
ما قدرت أفتح هذي الأغنية. جرّب غيرها.|I couldn't open this song. Try another one.
جاهزة في الديك {0}.|Ready on deck {0}.
انضافت لقائمة أغانيك.|Added to your songs.
هذي أغنية من النت، وما قدرت أجيبها. تأكد من النت.|This is an online song and I couldn't get it. Check your internet.
إذاعة مباشرة، وصوتها ما يدخل في تسجيل البرنامج.|Live station. Its sound isn't recorded by the program.
ما لقيت إذاعة. جرّب دولة ثانية أو اسم ثاني.|No station found. Try another country or name.
اضغط A أو B تنزل الأغنية في الديك، وتتحكم فيها مثل أغاني جهازك.|Tap A or B to load the song on a deck and control it like your own songs.
«غنّ عليها» تشتغل بس مع الأغاني اللي سمح أصحابها بتنزيلها.|"Sing it" works only with songs whose owners allow downloads.
ما قدرت أحمّل ملف الذكاء الاصطناعي ({0})|I couldn't download the AI file ({0})
أحمّل الذكاء الاصطناعي، أول مرة بس… {0} من {1} ميجا|Downloading the AI, first time only… {0} of {1} MB
التحميل انقطع. جرّب مرة ثانية.|The download was interrupted. Try again.
أفصل الأصوات… {0}٪|Separating… {0}%
أفصل الأصوات… {0}٪ (باقي {1} د)|Separating… {0}% ({1} min left)
أفصل الأصوات… {0}٪ (باقي {1} ث)|Separating… {0}% ({1} s left)
أفصل الأصوات بجودة عالية… {0}٪|Separating in high quality… {0}%
أفصل الأصوات بجودة عالية… {0}٪ (باقي {1} د)|Separating in high quality… {0}% ({1} min left)
أفصل الأصوات بجودة عالية… {0}٪ (باقي {1} ث)|Separating in high quality… {0}% ({1} s left)
ذاكرة الجهاز ما كفّت. جرّب «سريع»، أو أغنية أقصر، وسكّر التطبيقات الثانية.|Not enough memory. Try "Fast" or a shorter song, and close other apps.
ما قدرت أحمّل الذكاء الاصطناعي. تأكد من الإنترنت وجرّب مرة ثانية.|I couldn't download the AI. Check your internet and try again.
صوت|Sound
صوت {0}|Voice {0}
إيقاف مؤقت|Pause
ما فيه شي أشغّله. سجّل صوتك أو أضف أغنية.|Nothing to play. Record your voice or add a song.
كتم|Mute
لحاله|Solo
تعديل|Edit
مستوى {0}|{0} level
صوتك جاهز. قارن بين الأصلي والمعدّل من «تعديل».|Your voice is ready. Compare original and edited in "Edit".
تنظيف الضجيج|Noise cleaning
يشيل صوت المكيف والغرفة والشارع|Removes AC, room and street noise
إزالة صدى الغرفة|Remove room echo
يخفّف الرجّة اللي تطلع في الغرف الفاضية|Reduces the ringing of empty rooms
ضربات الهوا|Air pops
يشيل دقّة الهوا على المايك|Removes puffs of air on the mic
إزالة التنفس|Remove breaths
يخفض أصوات النفَس بين الجمل|Lowers breath sounds between lines
تخفيف الصفير|De-esser
يهدّي حروف س و ش الحادة|Softens sharp S and SH sounds
تصحيح النشاز|Pitch correction
يسحب النغمة لأقرب نوتة في المقام اللي اخترته|Pulls the pitch to the nearest note in your scale
تصفية الصوت|Voice polish
يوضّح الصوت ويشيل الدمدمة|Makes the voice clear and removes rumble
توازن الصوت|Compressor
يقرّب الصوت العالي والواطي من بعض|Evens out loud and quiet parts
يمين ويسار|Left and right
الوسط|Center
يمين {0}|Right {0}
يسار {0}|Left {0}
تقديم أو تأخير|Earlier or later
حجم المكان|Room size
{0} ث|{0} s
البيس|Bass
الحدّة|Treble
الاسم|Name
منحنى النغمة قبل التصحيح وبعده|Pitch curve before and after correction
الأصلي|Original
المعدّل|Edited
كما غنّيته|As you sang it
بعد التصحيح|After correction
نوتات المقام|Scale notes
الشدة|Strength
طبيعي ← روبوتي|Natural → Robotic
حافظ على الميند والزخارف|Keep slides and ornaments
نوع التصفية|Polish type
دافئ|Warm
لامع|Bright
طبّق التعديلات|Apply changes
نظّف وصحّح صوتي|Clean and tune my voice
شكل الصوت|Voice style
تحكم متقدم|Advanced controls
عالجه كغناء|Treat as vocals
افصل الأصوات|Separate the parts
المكان والمؤثرات|Space and effects
كرّر المسار لين تخلص الأغنية|Loop this track to the end of the song
انسخ المسار|Duplicate track
احذف المسار|Delete track
متأكد؟ اضغط مرة ثانية|Sure? Tap again
شلت {0} ضربة هوا|Removed {0} air pops
خفضت {0} نفَس|Lowered {0} breaths
{0} على سا = {1} (تلقائي)، متوسط التصحيح {2} سنت|{0} on Sa = {1} (auto), average correction {2} cents
{0} على سا = {1}، متوسط التصحيح {2} سنت|{0} on Sa = {1}, average correction {2} cents
{0} على سا = {1} (تلقائي)|{0} on Sa = {1} (auto)
{0} على سا = {1}|{0} on Sa = {1}
تركت {0} انزلاقة وزخرفة بدون تصحيح|Left {0} slides and ornaments uncorrected
ما قدرت أتتبع النغمة بوضوح. جرّب تسجيل أنظف وأعلى.|I couldn't track the pitch clearly. Try a cleaner, louder recording.
ما لقيت نغمة واضحة في التسجيل|No clear pitch found in the recording
طبّق التعديلات عشان يطلع المنحنى|Apply the changes to see the curve
أقرأ الملف…|Reading the file…
الملف طويل، الحد ٨ دقائق|The file is too long, the limit is 8 minutes
انضاف الصوت.|Sound added.
التسجيل قصير جداً|The recording is too short
صوت تجريبي|Demo voice
انحفظ التسجيل.|Recording saved.
يحمّل ٧٩ ميجا أول مرة بس. أغنية ٤ دقايق تاخذ من دقيقة إلى كم دقيقة حسب جوالك.|Downloads 79 MB the first time only. A 4-minute song takes one to a few minutes depending on your device.
أنقى، بس يحمّل ١٨٠ ميجا أول مرة ويحتاج جوال قوي ووقت أطول بكثير. الأفضل تسويها من اللابتوب.|Cleaner, but downloads 180 MB the first time, needs a strong device and takes much longer. Best done on a laptop.
فيه أغنية ثانية تنفصل الحين. انتظرها تخلص.|Another song is being separated. Wait for it to finish.
الأغنية مونو، والتخفيف البسيط ما ينفع معها. جرّب «شيل صوت المغني».|The song is mono, so light reduction won't work. Try "Remove the singer".
{0} (موسيقى)|{0} (music)
صوت المغني|Singer's voice
الطبول|Drums
الآلات|Instruments
جاهزة. مفتاح الأغنية تقريباً {0} ماجور. اضغط الزر الأحمر وغنّ.|Ready. The song key is about {0} major. Press the red button and sing.
جاهزة. مفتاح الأغنية تقريباً {0} مينور. اضغط الزر الأحمر وغنّ.|Ready. The song key is about {0} minor. Press the red button and sing.
وقّفت الفصل.|Separation stopped.
ما قدرت أشغّل الفصل على هذا الجهاز. جرّب «تخفيف بسيط للمغني».|Separation couldn't run on this device. Try "Light singer reduction".
أجهّز الفصل…|Preparing separation…
وقّف الفصل|Stop separation
ما قدرت أبدأ التسجيل: {0}|I couldn't start recording: {0}
أجهّز التسجيل…|Preparing the recording…
التسجيل قصير جداً. جرّب مرة ثانية.|The recording is too short. Try again.
ما وصلني صوت من المايك. تأكد من المايك المختار في «الأجهزة».|No sound came from the mic. Check the chosen mic in "Devices".
يسجّل… اضغط الزر الأحمر مرة ثانية للإيقاف|Recording… press the red button again to stop
أمزج الأغنية…|Mixing the song…
اغنيتي|My song
أغنيتي|My song
تم. تلقاها في «التنزيلات» باسم {0}|Done. Find it in "Downloads" as {0}
مساحة الجوال ما كفّت لحفظ المشروع.|Not enough space on the device to save the project.
أفتح المشروع…|Opening the project…
بدون اسم|Untitled
مفتوح|Open now
افتح|Open
انحفظ «{0}»|Saved "{0}"
ما قدرت أحفظ. المساحة ما تكفي.|I couldn't save. Not enough space.
المتصفح ما سمح بالحفظ.|The browser didn't allow saving.
تانبورا|Tanpura
انضافت التانبورا في الاستوديو.|Tanpura added in Studio.
رجعت خطوة.|Went back one step.
حرّك المؤشر الأبيض لمكان داخل المسار أول.|Move the white marker to a spot inside the track first.
تغيّرت السرعة والطبقة. لو ما عجبك اضغط «تراجع».|Speed and pitch changed. If you don't like it, press "Undo".
صوت فوق|Voice above
صوت تحت|Voice below
صوت عالي|High voice
أوكتاف تحت|Octave below
دبل|Double
انضاف «{0}». عدّل مستواه من مساره.|Added "{0}". Set its level on its track.
كورال من صوتك|Choir from your voice
يضيف مسار جديد يغنّي معك على نفس المقام.|Adds a new track that sings with you in the same scale.
قص وتعديل|Cut and edit
اقسمه عند المؤشر|Split at the marker
احذف اللي قبل المؤشر|Delete before the marker
احذف اللي بعد المؤشر|Delete after the marker
دخول تدريجي|Fade in
خروج تدريجي|Fade out
علّي الصوت للحد|Raise to max volume
اعكسه|Reverse
السرعة والطبقة|Speed and pitch
طبّقها على كل المسارات عشان ما تختلف|Apply to all tracks so they stay together
طبّق|Apply
حرّك السرعة أو الطبقة أول.|Move the speed or pitch first.
انقسم لمسارين.|Split into two tracks.
تم على ثانيتين.|Done over two seconds.
تم.|Done.
خلصت|Done
غنّ «آآ» من أوطى نوتة تقدر عليها، واطلع شوي شوي لأعلى نوتة.|Sing "aah" from your lowest note and slide up slowly to your highest.
من {0} إلى {1}|From {0} to {1}
ما سمعت نوتة ثابتة. جرّب مرة ثانية، وثبّت كل نوتة ثانية.|I didn't hear a steady note. Try again and hold each note for a second.
باص|Bass
باريتون|Baritone
تينور|Tenor
ألتو|Alto
سوبرانو|Soprano
مداك من {0} إلى {1}، يعني {2} أوكتاف. وسط صوتك {3}، وأقرب نوع: {4}.|Your range is {0} to {1}, about {2} octaves. Your middle is {3}. Closest type: {4}.
ألوان دي جيه|DJ colors
بنفسجي وفضي|Violet & silver
فضي|Silver
خمري|Wine
ذهبي|Gold
أزرق|Blue
أخضر|Green
موجة دي جيه|DJ wave
إيكولايزر|Equalizer
أسطوانة|Disc
سبيكر|Speaker
كاريوكي|Karaoke
كلمات متحركة ودرجة على غنائك|Moving lyrics and a score for your singing
وش بتغني اليوم؟|What will you sing today?
اختر أغنية، وتطلع لك كلماتها ونغمتها وأنت تغني، وبعدها درجتك.|Pick a song. Its lyrics and melody show while you sing, then you get a score.
أغنية من جهازك|Song from your device
أغانيك المجهّزة|Your prepared songs
جاهزة للغناء|Ready to sing
غنّ|Sing
جهّز أغنيتك|Set up your song
أغنية ثانية|Another song
اسم الأغنية|Song name
الفنان|Artist
الكلمات|Lyrics
ابحث عن الكلمات|Search for lyrics
زامنها بنفسك|Sync them yourself
أعد التزامن|Sync again
قدّم الكلمات أو أخّرها|Lyrics earlier or later
اكتب الكلمات أو عدّلها|Write or edit the lyrics
احفظ الكلمات|Save lyrics
خلّ صوته خفيف يساعدني|Keep the singer quietly to help me
طبقة الأغنية|Song key
نزّل الطبقة|Lower the key
ارفع الطبقة|Raise the key
اسمعها|Listen
نزّلها أو ارفعها لين تناسب صوتك.|Move it up or down until it suits your voice.
ابدأ الغناء|Start singing
البس سماعة، عشان المايك يسمع صوتك بس.|Wear headphones so the mic hears only you.
الدرجة تقيس ثبات نغمتك بس. عشان تقارنك بالمغني، لازم ينشال صوته من «جهّز أغنيتك» وتكون نغمته واضحة.|This score only measures how steady your pitch is. To be compared with the singer, remove their voice in "Set up your song" and it must have a clear melody.
انشال الصوت، بس ما لقيت نغمة واضحة للمغني. الدرجة بتقيس ثبات نغمتك.|The voice is removed, but I found no clear singer melody. The score will measure how steady your pitch is.
صوت المغني انشال.|The singer is removed.
شكل صوتك|Your voice style
قدّم صوتي أو أخّره|My voice earlier or later
شارك الأغنية|Share the song
بطاقة الدرجة|Score card
أعد الغناء|Sing again
غنّ صوت ثاني معه|Add a second voice
غيّر الكلمات أو الطبقة|Change lyrics or key
افتحها في الستيديو|Open in Studio
نغمة الأغنية ومؤشر صوتك|Song melody and your voice marker
هنا|Now
صوت المغني انشال، وتطلع لك نغمته وأنت تغني.|The singer is removed, and their melody shows while you sing.
تطلع لك الموسيقى لحالها، ونغمة المغني على الشاشة، والدرجة تصير أدق. أول مرة يحمّل ٧٩ ميجا.|You get the music alone, the singer's melody on screen, and a more accurate score. Downloads 79 MB the first time.
ما فيه كلمات للحين.|No lyrics yet.
الكلمات جاهزة ومتزامنة، {0} سطر.|Lyrics are ready and synced, {0} lines.
الكلمات جاهزة بس مو متزامنة، {0} سطر.|Lyrics are ready but not synced, {0} lines.
أدوّر على الكلمات…|Looking for the lyrics…
اختر أغنيتك. الأقرب لطول ملفك أول:|Choose your song. The closest to your file's length comes first:
ما لقيت كلمات بهذا الاسم. عدّل الاسم فوق، أو ألصق الكلمات بنفسك.|No lyrics found with this name. Edit the name above, or paste the lyrics yourself.
اختر|Choose
متزامنة|Synced
انحفظت الكلمات.|Lyrics saved.
أطلّع نغمة المغني…|Finding the singer's melody…
جاهزة. البس السماعة وابدأ الغناء.|Ready. Put on your headphones and start singing.
تغيّرت الطبقة.|Key changed.
اضغط «هنا» أول ما يبدأ كل سطر.|Press "Now" as each line starts.
غنّ وشوف نغمتك فوق.|Sing and watch your pitch above.
ما تغيّر شي. اضغط «هنا» مع كل سطر.|Nothing changed. Press "Now" with each line.
تزامنت الكلمات.|Lyrics synced.
ممتاز!|Excellent!
حلو!|Nice!
قريب، كمّل|Close, keep going
اسمع النغمة وقرّب منها|Listen to the melody and get closer
غنّيت أقل من ٥ ثواني، فما انحفظت.|You sang less than 5 seconds, so it wasn't saved.
أحسب درجتك…|Working out your score…
{0} من ٥ نجوم|{0} out of 5 stars
النغمة|Pitch
ثبات النغمة|Steady pitch
لحقت على المغني|Kept up
كم غنّيت|How much you sang
أداء ممتاز!|Excellent performance!
حلو مرة!|Very nice!
زين، وتقدر أحسن.|Good, and you can do better.
بداية طيبة. جرّب مرة ثانية.|A good start. Try again.
جرّب طبقة أوطى أو أعلى، وغنّ مرة ثانية.|Try a lower or higher key and sing again.
الصوت الأول|First voice
صوتك لسه يتجهز. انتظر شوي.|Your voice is still being prepared. Wait a moment.
أجهّز الأغنية…|Preparing the song…
تم. تلقاها في «التنزيلات».|Done. Find it in "Downloads".
جاهزة، اضغط للمشاركة|Ready, tap to share
هذا الجهاز ما يدعم المشاركة، فنزّلتها لك في «التنزيلات».|This device doesn't support sharing, so I saved it in "Downloads".
صوتك جاهز.|Your voice is ready.
اعرضها بحروف إنجليزية|Show in English letters
اعرضها بالحروف الهندية|Show in Hindi letters
تعديلات اختيارية|Optional changes
أجهّز أغنيتك…|Getting your song ready…
ما لقيت كلمات لهذه الأغنية. تقدر تغني بدونها، أو تكتب اسمها الصحيح تحت.|No lyrics found for this song. You can sing without them, or type its correct name below.
ما قدرت أجيب الكلمات. تأكد من النت، أو غنّ بدونها.|Couldn't get the lyrics. Check your internet, or sing without them.
جاهزة! الكلمات راكبة على صوت المغني.|Ready! The lyrics follow the singer's voice.
جاهزة، بس توقيت الكلمات تقريبي في هذه الأغنية.|Ready, but the lyrics timing is approximate for this song.
جاهزة. الكلمات على توقيتها الأصلي.|Ready. The lyrics use their original timing.
أحمّل ملف التزامن، أول مرة بس… {0} من {1} ميجا|Downloading the timing file, first time only… {0} of {1} MB
أجهّز التزامن…|Getting the timing ready…
أركّب الكلمات على صوت المغني… {0}٪|Placing the lyrics on the singer's voice… {0}%
© 2026 مهيار. جميع الحقوق محفوظة.|© 2026 Mahyar. All rights reserved.
لونين|Two colors
ملوّنة|Rainbow
اللون الأول|First color
اللون الثاني|Second color
لونين 1|Two colors 1
لونين 2|Two colors 2
لونين 3|Two colors 3
لونين 4|Two colors 4
لونين 5|Two colors 5
لونين 6|Two colors 6
فيديو للنشر|Video to post
شكل الفيديو|Video preview
١٥ ثانية|15 sec
٣٠ ثانية|30 sec
دقيقة|1 minute
كاملة|Full song
من وين يبدأ|Start at
اسمع المقطع|Hear the clip
اصنع الفيديو|Make the video
إلغاء|Cancel
خلّ البرنامج مفتوح لين يخلص.|Keep the program open until it is done.
شارك الفيديو|Share the video
نزّله|Download
عدّله|Change it
جاهز! {0} ميجا.|Ready! {0} MB.
وقّفت الفيديو.|Video stopped.
متصفحك ما يقدر يصنع فيديو. حدّثه أو افتح البرنامج من Chrome.|Your browser cannot make videos. Update it or open the program in Chrome.
دويتو|Duet
أنا|Me
صاحبك|Your friend
دويتو وصلك|Open a duet you got
دويتو مع صاحبك|Duet with a friend
تغني أسطرك، وترسل له ملف واحد. يفتحه في هذا البرنامج ويغني أسطره، ويطلع لكم الدويتو كامل.|You sing your lines and send one file. Your friend opens it in this program, sings the other lines, and the duet is complete.
اسمك|Your name
اسم صاحبك|Friend's name
كيف تقسمونها|How to split it
سطر وسطر|Line by line
كل ٤ أسطر|Every 4 lines
نص ونص|Half and half
مع بعض|Together
تمام|OK
ألغِ الدويتو|Cancel duet
تمام. غنّ دورك، وبعدها أرسله لصاحبك.|OK. Sing your part, then send it to your friend.
دويتو مع {0}: تغنون كلكم مع بعض.|Duet with {0}: you both sing everything.
دويتو مع {0}: أسطرك تطلع بنفسجية، وأسطر صاحبك زرقا.|Duet with {0}: your lines are violet, your friend's are blue.
دورك|Your turn
دورك خلص! أرسله إلى {0} عشان يكتمل الدويتو.|Your part is done! Send it to {0} to sing the rest.
أرسل الدويتو|Send the duet
جاهز، اضغط للإرسال|Ready, tap to send
أجهّز الدويتو…|Preparing the duet…
أفتح الدويتو…|Opening the duet…
وصلك دويتو من {0}. غنّ أسطرك ويكتمل.|You got a duet from {0}. Sing your lines to complete it.
ملف الدويتو ناقص. اطلب من صاحبك يرسله مرة ثانية.|The duet file is incomplete. Ask your friend to send it again.
هذا الملف ما فيه دويتو. اطلب من صاحبك يرسله لك كمستند، مو كمقطع صوتي.|This file has no duet in it. Ask your friend to send it as a document, not as audio.
نزّلته لك في «التنزيلات». أرسله لصاحبك كمستند، ويفتحه من «دويتو وصلك».|Saved in "Downloads". Send it to your friend as a document; they open it from "Open a duet you got".
مدرّب الجُمل|Line coach
كل الجُمل|All lines
أصعب الجُمل بس|Hardest lines only
{0} من {1} جملة مضبوطة. هذي اللي تحتاج شغل:|{0} of {1} lines are on pitch. These need work:
كل الجُمل مضبوطة، ما شاء الله!|Every line is on pitch. Great!
تدرّب|Practice
ما غنيتها كاملة|Not sung fully
نازل عن النغمة|Below the note
طالع عن النغمة|Above the note
النغمة مو ثابتة|Pitch is not steady
مضبوطة|On pitch
تدرّب على الجملة|Practice the line
رجوع للنتيجة|Back to the result
اسمع المغني|Hear the singer
غنّها|Sing it
مرة ثانية|Again
اسمع محاولتك|Hear your try
حطها في أغنيتي|Put it in my song
الجملة التالية|Next line
اسمع المغني، وبعدها غنّها لحالها.|Listen to the singer, then sing it on its own.
ممتاز! ضبطتها.|Excellent! You got it.
كانت {0}٪|It was {0}%
أسمع جملتك…|Listening to your line…
أركّب الجملة في أغنيتك…|Putting the line in your song…
انحطت الجملة في أغنيتك، والدرجة تحدّثت.|The line is in your song and the score is updated.
تطورك|Your progress
متوسط درجاتك كل أسبوع|Average score each week
هذا الأسبوع|This week
الأسبوع الماضي|Last week
قبل {0} أسابيع|{0} weeks ago
غنيتها {0} مرات|Sung {0} times
أول مرة {0}|First time {0}
أحسن درجة {0}|Best score {0}
شغّل أغنية في الديك عشان تسمع الفرق.|Play a song in this deck to hear the difference.
شاشة دي جي كاملة|Full DJ screen
اطلع من الشاشة الكاملة|Leave full screen
أغاني|Songs
تسجيل|Record
اقلب الجوال بالعرض|Turn your phone sideways
عشان تطلع لك كل الأزرار قدامك.|So every control fits in front of you.
حزمة الأصوات|Sound pack
الأزرار اللي عليها ↻ إيقاع يكرر، ويمشي مع سرعة أغنيتك.|Pads marked ↻ are looping beats that follow your song's speed.
أساسي|Basic
إلكتروني|Electronic
تكسير|Crush
بيس+|Bass+
دها|Dha
نا|Na
غي|Ghe
تين|Dhin
سيتار طالع|Sitar run
دول هندي|Dhol
دُم قوي|Big doum
طق|Tek hit
صك|Sak
كف|Hand clap
عود نازل|Oud run
خليجي سريع|Fast Khaliji
طبول هادية|Calm drums
كفوف|Claps
سنير|Snare
كلاب|Clap hit
هات|Hat
808 نازل|808 slide
ضربة|Stab
خدش|Scratch cut
بوم باب|Boom bap
دريل|Drill
لوفاي|Lo-fi
كيك قوي|Hard kick
سنير حاد|Sharp snare
هات مفتوح|Open hat
ووبل|Wobble
ليد|Lead
كورد|Chord
سحبة|Sweep
دروب|Drop
تكنو|Techno
دبستب|Dubstep
درم آند بيس|Drum & bass
قص نغمة|Cut a ringtone
ادمج أغنيتين|Join two songs
اختر من أغانيك|Pick from your songs
من جهازي|From my device
الأغنية كاملة، حرّك الدائرتين لبداية النغمة ونهايتها|The whole song. Move the two circles to the ringtone's start and end
البداية|Start
النهاية|End
قدّم البداية|Start earlier
أخّر البداية|Start later
قدّم النهاية|End earlier
أخّر النهاية|End later
الطول بالثواني:|Length in seconds:
أقوى مقطع|Strongest part
دخول وخروج ناعم|Fade in and out
اسمع النغمة|Hear it
نزّل النغمة|Download ringtone
في الأندرويد: الإعدادات، ثم الصوت، ثم نغمة الرنين، واختر الملف من جهازك.|On Android: Settings, then Sound, then Ringtone, and pick the file from your device.
الأولى|First
الثانية|Second
الأغنية الأولى|First song
الأغنية الثانية|Second song
ورا بعض|One after another
فوق بعض|On top of each other
مدة التداخل بينهم|Overlap between them
بدون تداخل|No overlap
متى تدخل الثانية|When the second comes in
صوت الأغنية الأولى|First song volume
صوت الأغنية الثانية|Second song volume
خلّ سرعة الثانية مثل الأولى، ودقاتهم مع بعض|Match the second song's speed and beats to the first
اسمع مكان الدمج|Hear the join
أضفها لأغانيك|Add to my songs
نزّلها MP3|Download MP3
أقرأ الأغنية…|Reading the song…
الأغنية أقصر من اللازم.|The song is too short.
الأغنية طويلة، الحد ١٠ دقايق.|The song is too long. The limit is 10 minutes.
أحوّلها MP3…|Converting to MP3…
نغمة|Ringtone
أوحّد السرعة…|Matching the speed…
أدمج…|Joining…
انضافت لأغانيك.|Added to your songs.
فيه نسخة جديدة من البرنامج.|A new version is ready.
حدّث الحين|Update now
وقّف التسجيل أول.|Stop recording first.
نسخة {0}|Version {0}
درجتي|My score
نزلت بطاقة الدرجة في «التنزيلات».|The score card is saved in "Downloads".
`;
const LX = { on: false, map: new Map(), pats: [], src: new WeakMap(), miss: new Set() };
{
  const ar = /[\u0600-\u06ff]/, esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const l of LANG_LIST.split('\n')) { const k = l.indexOf('|'); if (k < 0) continue; const a = l.slice(0, k), e = l.slice(k + 1); if (/\{\d\}/.test(a)) LX.pats.push([new RegExp('^' + a.split(/\{\d\}/).map(esc).join('([\\s\\S]+?)') + '$'), e, a.replace(/\{\d\}/g, '').length]); else LX.map.set(a, e); }
  LX.pats.sort((a, b) => b[2] - a[2]); // the most specific pattern wins
  const num = s => s.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٪/g, '%');
  const find = (s, deep) => { if (!ar.test(s)) return s; const hit = LX.map.get(s); if (hit !== undefined) return hit; if (s.includes(' ·')) return s.split(' ·').map(x => find(x.trim(), deep)).join(' · ').trimEnd(); for (const [re, e] of LX.pats) { const m = re.exec(s); if (m) return e.replace(/\{(\d)\}/g, (x, i) => { const v = m[+i + 1]; return deep < 2 ? find(v, deep + 1) : num(v); }); } const n = num(s); if (ar.test(n) && !deep) LX.miss.add(s); return n; };
  LX.tr = s => { if (!LX.on || typeof s !== 'string' || !ar.test(s)) return s; const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s); return m[1] + find(m[2].replace(/\s+/g, ' '), 0) + m[3]; };
  const ATT = ['aria-label', 'placeholder', 'title', 'label'], MINE = '#langBtn,#kSongs b,#kOld b,#kHits b,#kHits small,#kLines .r,#kSt,#kSong,#dLine,#kRows b,#kUps b,#kName,#djList b,#netList b,#netList small,#lyrBox,script,style,textarea', NAMES = '.trk .hd b,#songFileName,#pList b,#takes b,.dn,#netName'; // names: only our own default names change
  const put = (o, key, get, set, name) => { let r = LX.src.get(o); if (!r) LX.src.set(o, r = {}); const v = get(), c = r[key]; if (!c || v !== c.out) r[key] = { ar: v, out: v }; const q = r[key], t = LX.on ? LX.tr(q.ar) : q.ar, w = name && ar.test(t) ? q.ar : t; q.out = w; if (w !== v) set(w); };
  const text = n => { if (n.parentElement && !n.parentElement.closest(MINE)) put(n, 't', () => n.data, v => { n.data = v; }, n.parentElement && n.parentElement.closest(NAMES)); };
  const attrs = e => { if (e.id !== 'langBtn') for (const a of ATT) if (e.hasAttribute(a)) put(e, a, () => e.getAttribute(a), v => e.setAttribute(a, v)); };
  const walk = root => { if (root.nodeType === 3) return text(root); if (root.nodeType !== 1) return; attrs(root); const w = document.createTreeWalker(root, 5); let n; while ((n = w.nextNode())) n.nodeType === 3 ? text(n) : attrs(n); };
  new MutationObserver(l => { if (!LX.on) return; for (const m of l) { if (m.type === 'characterData') text(m.target); else if (m.type === 'attributes') attrs(m.target); else m.addedNodes.forEach(walk); } }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATT });
  const CP = CanvasRenderingContext2D.prototype, ft = CP.fillText; CP.fillText = function (s, ...a) { return ft.call(this, LX.on ? LX.tr(s) : s, ...a); };
  LX.set = (en, keep) => {
    LX.on = en; const h = document.documentElement; h.lang = en ? 'en' : 'ar'; h.dir = en ? 'ltr' : 'rtl'; walk(h); const b = document.getElementById('langBtn'); b.textContent = en ? 'ع' : 'EN'; b.lang = en ? 'ar' : 'en'; b.setAttribute('aria-label', en ? 'العربية' : 'English');
    if (keep) { try { localStorage.setItem('vs-lang', en ? 'en' : 'ar'); } catch (e) { /* storage blocked */ } } dispatchEvent(new Event('resize'));
  };
  LX.date = () => LX.on ? 'en' : 'ar';
  let sv = null; try { sv = localStorage.getItem('vs-lang'); } catch (e) { /* storage blocked */ }
  document.getElementById('langBtn').onclick = () => LX.set(!LX.on, true); if (sv === 'en') LX.set(true);
}
const tr = LX.tr;

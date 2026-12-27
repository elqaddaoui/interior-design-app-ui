/** Texts of the creation step designs and Admin > Creation steps (namespace `wz`). One row per key: [fr, ar, dar]. */
type Row = [fr: string, ar: string, dar: string];
const T: Record<string, Row> = {
  k_photo: ['Photo', 'الصورة', 'التصويرة'], k_room: ['Pièce', 'الغرفة', 'البيت'], k_style: ['Style', 'الستايل', 'الستايل'], k_mode: ['Finitions', 'اللمسات', 'اللمسات'],
  h_photo: ['Montrez-nous votre pièce', 'أرنا غرفتك', 'ورينا البيت ديالك'],
  h_room: ['De quelle pièce s’agit-il ?', 'ما نوع هذه الغرفة؟', 'أشمن بيت هادا؟'],
  h_style: ['Choisissez votre ambiance', 'اختر الأجواء التي تحبها', 'اختار الجو لي كيعجبك'],
  h_mode: ['Dernière touche', 'اللمسة الأخيرة', 'اللمسة الأخيرة'],
  left_many: ['Encore {{n}} étapes', 'بقيت {{n}} خطوات', 'بقاو {{n}} ديال الخطوات'],
  left_two: ['Encore 2 étapes', 'بقيت خطوتان', 'بقاو جوج خطوات'],
  left_one: ['Plus qu’une étape', 'بقيت خطوة واحدة', 'بقات خطوة وحدة'],
  ready: ['Tout est prêt !', 'كل شيء جاهز!', 'كلشي واجد!'],
  yourDesign: ['Votre design', 'تصميمك', 'التصميم ديالك'],
  collected: ['{{n}}/{{total}} choix faits', '{{n}}/{{total}} اختيارات', '{{n}}/{{total}} ديال الاختيارات'],
  points: ['points', 'نقطة', 'نقطة'],
  reward: ['Au bout : votre design', 'في النهاية: تصميمك', 'فالأخير: التصميم ديالك'],
  freeReward: ['Au bout : votre design gratuit', 'في النهاية: تصميمك المجاني', 'فالأخير: التصميم ديالك فابور'],
  unlocked: ['Débloqué ! Lancez la création', 'تم الفتح! ابدأ الإنشاء', 'تحلات! يالله صاوب'],
  fromExplore: ['Déjà choisi dans Explorer', 'تم اختياره من استكشف', 'مختار من اكتاشف'],
  // Admin
  title: ['Étapes de création', 'خطوات الإنشاء', 'خطوات الإنشاء'],
  intro: ['Choisissez le design des pages de création (photo, pièce, style, finitions). Les aperçus sont interactifs et utilisent vos contenus.', 'اختر تصميم صفحات الإنشاء (الصورة، الغرفة، الستايل، اللمسات). المعاينات تفاعلية وتستعمل محتواك.', 'اختار الشكل ديال صفحات الإنشاء (التصويرة، البيت، الستايل، اللمسات). المعاينات خدامين وكيستعملو المحتوى ديالك.'],
  use: ['Utiliser ce design', 'استعمال هذا التصميم', 'استعمل هاد الشكل'],
  inUse: ['Choisi', 'مختار', 'مختار'],
  play: ['Lecture', 'تشغيل', 'شغّل'], pause: ['Pause', 'إيقاف', 'وقّف'],
  save: ['Enregistrer', 'حفظ', 'حفظ'], discard: ['Annuler', 'تجاهل', 'تجاهل'], saved: ['Design enregistré', 'تم حفظ التصميم', 'تحفظ الشكل'],
  d_journey: ['Parcours', 'الرحلة', 'الطريق'], d_journey_d: ['Étapes numérotées reliées : la ligne se remplit et chaque étape finie est cochée.', 'خطوات مرقمة ومتصلة: الخط يمتلئ وكل خطوة مكتملة تُعلّم.', 'خطوات مرقمين ومربوطين: الخط كيتعمر وكل خطوة سالات كتعلّم.'],
  d_ring: ['Anneau', 'الحلقة', 'الدويرة'], d_ring_d: ['Un grand anneau et un pourcentage qui monte à chaque choix.', 'حلقة كبيرة ونسبة مئوية ترتفع مع كل اختيار.', 'دويرة كبيرة ونسبة كتطلع مع كل اختيار.'],
  d_ticket: ['Ticket de design', 'بطاقة التصميم', 'ورقة التصميم'], d_ticket_d: ['La photo, la pièce et le style viennent remplir la carte du design en direct.', 'الصورة والغرفة والستايل تملأ بطاقة التصميم مباشرة.', 'التصويرة والبيت والستايل كيعمرو البطاقة فالبلاصة.'],
  d_story: ['Story immersive', 'قصة غامرة', 'ستوري'], d_story_d: ['Grand visuel, barres façon stories et numéro d’étape géant.', 'صورة كبيرة وأشرطة كالقصص ورقم خطوة ضخم.', 'تصويرة كبيرة وشرطات بحال الستوري ونمرة كبيرة.'],
  d_quest: ['Défi', 'التحدي', 'التحدي'], d_quest_d: ['Des points à chaque étape, une jauge et une récompense à débloquer.', 'نقاط في كل خطوة، مؤشر وجائزة للفتح.', 'نقط فكل خطوة، عداد وهدية كتحل فالأخير.'],
  d_classic: ['Classique', 'الكلاسيكي', 'الكلاسيكي'], d_classic_d: ['La présentation d’origine, sobre et sans animation.', 'العرض الأصلي البسيط بدون حركة.', 'الشكل الأصلي، بسيط وبلا حركة.'],
};
const pick = (i: 0 | 1 | 2) => Object.fromEntries(Object.entries(T).map(([k, v]) => [k, v[i]]));
export const wizardTexts = { fr: pick(0), ar: pick(1), dar: pick(2) };

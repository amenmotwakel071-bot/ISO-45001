export interface SampleQuestionSeed {
  clauseCode: string;
  clauseTitle: string;
  clauseTitleAr: string;
  questionText: string;
  questionTextAr: string;
  guidance: string;
  guidanceAr: string;
  sortOrder: number;
  isRequired: boolean;
}

export const SAMPLE_COMPANY = {
  name: 'ABC Manufacturing Company',
  nameAr: 'شركة ABC للتصنيع',
  industry: 'Industrial Manufacturing (Sample Data)',
  industryAr: 'التصنيع الصناعي (بيانات تجريبية)',
  country: 'Saudi Arabia / UAE (Sample)',
  countryAr: 'المملكة العربية السعودية / الإمارات (نموذج تجريبي)',
};

export const SAMPLE_DEPARTMENTS = [
  {
    code: 'PROD',
    name: 'Production',
    nameAr: 'الإنتاج',
    managerName: 'Sample Production Lead',
    description: 'Primary fabrication, assembly lines, and shop-floor machinery operations (Sample Data).',
  },
  {
    code: 'MAINT',
    name: 'Maintenance',
    nameAr: 'الصيانة',
    managerName: 'Sample Maintenance Supervisor',
    description: 'Preventive mechanical/electrical maintenance and lockout-tagout controls (Sample Data).',
  },
  {
    code: 'WHSE',
    name: 'Warehouse',
    nameAr: 'المستودعات',
    managerName: 'Sample Logistics Coordinator',
    description: 'Material handling, forklift aisles, chemical storage, and loading docks (Sample Data).',
  },
  {
    code: 'HR',
    name: 'Human Resources',
    nameAr: 'الموارد البشرية',
    managerName: 'Sample HR Manager',
    description: 'Competency verification, induction training records, and medical fitness tracking (Sample Data).',
  },
  {
    code: 'HSE',
    name: 'Health and Safety',
    nameAr: 'الصحة والسلامة المهنية',
    managerName: 'Sample OH&S Officer',
    description: 'OH&S management system governance, hazard register, and emergency readiness (Sample Data).',
  },
];

export const SAMPLE_TEMPLATE = {
  title: 'ISO 45001:2018 Core Internal Audit Checklist (Sample Clauses 4–10)',
  titleAr: 'قائمة تدقيق داخلي أساسية لمعيار ISO 45001:2018 (نموذج البنود 4–10)',
  description:
    'Original sample audit checklist covering ISO 45001 Clauses 4 through 10 for internal OH&S review. Clearly marked as sample data.',
  descriptionAr:
    'قائمة تدقيق نموذجية أصلية تغطي البنود من 4 إلى 10 من معيار ISO 45001 للمراجعة الداخلية للصحة والسلامة المهنية (بيانات تجريبية).',
  standardVersion: 'ISO 45001:2018',
};

export const SAMPLE_QUESTIONS: SampleQuestionSeed[] = [
  {
    clauseCode: '4.1',
    clauseTitle: 'Understanding the organization and its context',
    clauseTitleAr: 'فهم المنظمة وسياقها',
    questionText:
      'Has the organization identified internal and external issues (e.g., workforce demographics, equipment age, shift patterns, regulatory climate) relevant to OH&S outcomes?',
    questionTextAr:
      'هل حددت المنظمة القضايا الداخلية والخارجية ذات الصلة بنتائج نظام إدارة الصحة والسلامة المهنية (مثل أنماط المناوبات وعمر المعدات والمتطلبات التنظيمية)؟',
    guidance: 'Review the documented context register or annual management briefing minutes.',
    guidanceAr: 'مراجعة سجل السياق الموثق أو محاضر مراجعة الإدارة السنوية.',
    sortOrder: 1,
    isRequired: true,
  },
  {
    clauseCode: '4.2',
    clauseTitle: 'Understanding the needs and expectations of workers and other interested parties',
    clauseTitleAr: 'فهم احتياجات وتوقعات العاملين والأطراف المعنية الأخرى',
    questionText:
      'Are the OH&S needs and expectations of shop-floor workers, contractors, and regulatory authorities captured and reviewed periodically?',
    questionTextAr:
      'هل يتم حصر ومراجعة احتياجات وتوقعات العاملين والمقاولين والجهات التنظيمية في مجال الصحة والسلامة المهنية بشكل دوري؟',
    guidance: 'Inspect stakeholder registers, union/safety committee logs, and contractor feedback.',
    guidanceAr: 'فحص سجلات الأطراف المعنية ومحاضر لجان السلامة وملاحظات المقاولين.',
    sortOrder: 2,
    isRequired: true,
  },
  {
    clauseCode: '4.3',
    clauseTitle: 'Determining the scope of the OH&S management system',
    clauseTitleAr: 'تحديد نطاق نظام إدارة الصحة والسلامة المهنية',
    questionText:
      'Is the OH&S management system scope clearly defined, accessible as documented information, and aligned with all physical plant boundaries and activities?',
    questionTextAr:
      'هل نطاق نظام إدارة الصحة والسلامة المهنية محدد بوضوح ومتاح كمعلومات موثقة ومتوافق مع جميع مرافق وأنشطة المنشأة؟',
    guidance: 'Check the OH&S manual scope statement against actual production, warehouse, and maintenance zones.',
    guidanceAr: 'التحقق من مطابقة بيان النطاق مع مناطق الإنتاج والمستودعات والصيانة الفعلية.',
    sortOrder: 3,
    isRequired: true,
  },
  {
    clauseCode: '5.1',
    clauseTitle: 'Leadership and commitment',
    clauseTitleAr: 'القيادة والالتزام',
    questionText:
      'Does top management demonstrate visible leadership for safe workplaces by allocating budgets, walking operational zones, and supporting safety stop-work authority?',
    questionTextAr:
      'هل تُظهر الإدارة العليا التزاماً فعلياً بسلامة بيئة العمل من خلال تخصيص الميزانيات والجولات الميدانية ودعم صلاحية إيقاف العمل غير الآمن؟',
    guidance: 'Verify safety walk logs, OH&S budget approvals, and interviews with supervisors.',
    guidanceAr: 'التحقق من سجلات جولات السلامة واعتمادات ميزانية السلامة ومقابلات المشرفين.',
    sortOrder: 4,
    isRequired: true,
  },
  {
    clauseCode: '5.2',
    clauseTitle: 'OH&S policy',
    clauseTitleAr: 'سياسة الصحة والسلامة المهنية',
    questionText:
      'Is the OH&S policy signed by top management, communicated in languages understood by all workers, and committed to eliminating hazards and reducing risks?',
    questionTextAr:
      'هل سياسة الصحة والسلامة المهنية معتمدة من الإدارة العليا ومبلغة بلغات يفهمها جميع العاملين وتتضمن الالتزام بإزالة المخاطر؟',
    guidance: 'Look for posted policies in Arabic and English across break rooms and onboarding packs.',
    guidanceAr: 'التأكد من عرض السياسة باللغتين العربية والإنجليزية في مواقع العمل وملفات التوجيه.',
    sortOrder: 5,
    isRequired: true,
  },
  {
    clauseCode: '5.4',
    clauseTitle: 'Consultation and participation of workers',
    clauseTitleAr: 'التشاور ومشاركة العاملين',
    questionText:
      'Are non-managerial workers actively consulted on hazard identification, PPE selection, and incident investigations without fear of reprisal?',
    questionTextAr:
      'هل يتم إشراك العاملين غير الإداريين واستشارتهم بفعالية في تحديد المخاطر واختيار معدات الوقاية الشخصية والتحقيق في الحوادث دون خوف من أي عقوبة؟',
    guidance: 'Review safety committee attendance lists showing operator representation and action follow-up.',
    guidanceAr: 'مراجعة قوائم حضور لجان السلامة لتمثيل الفنيين والمشغلين ومتابعة التوصيات.',
    sortOrder: 6,
    isRequired: true,
  },
  {
    clauseCode: '6.1.2',
    clauseTitle: 'Hazard identification and assessment of risks and opportunities',
    clauseTitleAr: 'تحديد المخاطر وتقييم المخاطر والفرص',
    questionText:
      'Does the department maintain an up-to-date Hazard Identification and Risk Assessment (HIRA) covering routine, non-routine, and maintenance tasks?',
    questionTextAr:
      'هل يحتفظ القسم بسجل محدث لتحديد المخاطر وتقييمها (HIRA) يغطي الأعمال الروتينية وغير الروتينية وأعمال الصيانة؟',
    guidance: 'Sample 3 active tasks and verify control measures match the documented risk assessment.',
    guidanceAr: 'فحص 3 مهام عمل فعلية والتحقق من تطابق ضوابط السلامة المطبقة مع تقييم المخاطر الموثق.',
    sortOrder: 7,
    isRequired: true,
  },
  {
    clauseCode: '6.1.3',
    clauseTitle: 'Determination of legal requirements and other requirements',
    clauseTitleAr: 'تحديد المتطلبات القانونية والمتطلبات الأخرى',
    questionText:
      'Is there a current register of applicable national occupational safety laws, fire codes, and industrial permits linked to operational controls?',
    questionTextAr:
      'هل يوجد سجل محدث للأنظمة الوطنية للسلامة المهنية واشتراطات الوقاية من الحريق والتراخيص المرتبطة بضوابط التشغيل؟',
    guidance: 'Check last legal register review date and verify validity of statutory equipment inspections.',
    guidanceAr: 'التحقق من تاريخ آخر تحديث للسجل القانوني وصلاحية شهادات الفحص النظامي للمعدات.',
    sortOrder: 8,
    isRequired: true,
  },
  {
    clauseCode: '6.2',
    clauseTitle: 'OH&S objectives and planning to achieve them',
    clauseTitleAr: 'أهداف الصحة والسلامة المهنية والتخطيط لتحقيقها',
    questionText:
      'Are measurable OH&S objectives established with assigned owners, target dates, and tracked progress metrics?',
    questionTextAr:
      'هل تم وضع أهداف قابلة للقياس للصحة والسلامة المهنية مع تحديد المسؤولين والمواعيد المستهدفة ومؤشرات المتابعة؟',
    guidance: 'Inspect the annual OH&S KPI plan and quarterly progress reviews.',
    guidanceAr: 'فحص خطة مؤشرات الأداء السنوية للسلامة وتقارير المراجعة ربع السنوية.',
    sortOrder: 9,
    isRequired: true,
  },
  {
    clauseCode: '7.2',
    clauseTitle: 'Competence',
    clauseTitleAr: 'الكفاءة',
    questionText:
      'Do personnel performing safety-critical work (forklift operation, electrical work, confined space, LOTO) hold verified training and valid authorizations?',
    questionTextAr:
      'هل يمتلك العاملون في المهام الحرجة للسلامة (قيادة الرافعات الشوكية، الأعمال الكهربائية، الأماكن المغلقة، العزل) تدريباً موثقاً وتصاريح سارية؟',
    guidance: 'Cross-check training matrix records for 3 randomly selected operators or technicians.',
    guidanceAr: 'مطابقة مصفوفة التدريب والشهادات لثلاثة مشغلين أو فنيين يتم اختيارهم عشوائياً.',
    sortOrder: 10,
    isRequired: true,
  },
  {
    clauseCode: '7.5',
    clauseTitle: 'Documented information',
    clauseTitleAr: 'المعلومات الموثقة',
    questionText:
      'Are safety SOPs, chemical SDS sheets, and inspection logs version-controlled, legible, and readily available at point of use?',
    questionTextAr:
      'هل إجراءات العمل الآمنة وصحائف بيانات سلامة المواد الكيميائية وسجلات الفحص مضبوطة الإصدار ومقروءة ومتاحة في مواقع العمل؟',
    guidance: 'Verify SDS binders/digital kiosks at chemical storage and workstation SOP revision dates.',
    guidanceAr: 'فحص توفر صحائف السلامة الكيميائية في مناطق التخزين وتواريخ اعتماد تعليمات العمل.',
    sortOrder: 11,
    isRequired: true,
  },
  {
    clauseCode: '8.1.2',
    clauseTitle: 'Eliminating hazards and reducing OH&S risks',
    clauseTitleAr: 'إزالة المخاطر وتقليل مخاطر الصحة والسلامة المهنية',
    questionText:
      'Are machine guards, interlocks, Lockout/Tagout (LOTO) devices, and engineering controls prioritized over relying solely on PPE?',
    questionTextAr:
      'هل تُمنح الأولوية للحواجز الواقية وأنظمة القفل والعزل (LOTO) والضوابط الهندسية قبل الاعتماد على معدات الوقاية الشخصية فقط؟',
    guidance: 'Observe live equipment guarding and inspect recent LOTO permit logs.',
    guidanceAr: 'معاينة الحواجز الواقية على الآلات ومراجعة سجلات تصاريح العزل والطاقة.',
    sortOrder: 12,
    isRequired: true,
  },
  {
    clauseCode: '8.1.4',
    clauseTitle: 'Procurement and contractors',
    clauseTitleAr: 'المشتريات والمقاولون',
    questionText:
      'Are external contractors screened for safety competence, inducted before site entry, and monitored against permit-to-work requirements?',
    questionTextAr:
      'هل يتم تقييم المقاولين الخارجيين من حيث كفاءة السلامة وتزويدهم بالتوجيه الوقائي قبل دخول الموقع ومراقبتهم وفق تصاريح العمل؟',
    guidance: 'Sample active contractor work permits and site induction sign-off sheets.',
    guidanceAr: 'فحص نماذج تصاريح العمل السارية للمقاولين وسجلات التوجيه الأمني.',
    sortOrder: 13,
    isRequired: true,
  },
  {
    clauseCode: '8.2',
    clauseTitle: 'Emergency preparedness and response',
    clauseTitleAr: 'الاستعداد والاستجابة للطوارئ',
    questionText:
      'Are emergency exits unobstructed, fire extinguishers/eyewash stations inspected monthly, and evacuation drills evaluated for corrective improvements?',
    questionTextAr:
      'هل مخارج الطوارئ خالية من العوائق ويتم فحص طفايات الحريق ومحطات غسل العيون شهرياً وتقييم تجارب الإخلاء؟',
    guidance: 'Walk emergency corridors, check inspection tags, and review the last evacuation drill report.',
    guidanceAr: 'تفقّد مسارات الهروب وبطاقات الفحص الشهرية وتقرير آخر تجربة إخلاء.',
    sortOrder: 14,
    isRequired: true,
  },
  {
    clauseCode: '9.1.2',
    clauseTitle: 'Evaluation of compliance',
    clauseTitleAr: 'تقييم الامتثال',
    questionText:
      'Does the organization periodically evaluate compliance with applicable OH&S legal and statutory requirements and retain documented results?',
    questionTextAr:
      'هل تجري المنظمة تقييماً دورياً للامتثال للمتطلبات القانونية والتنظيمية الخاصة بالسلامة وتحتفظ بنتائج موثقة؟',
    guidance: 'Inspect the latest compliance evaluation report and any resulting action items.',
    guidanceAr: 'مراجعة أحدث تقرير لتقييم الامتثال القانوني والإجراءات الناتجة عنه.',
    sortOrder: 15,
    isRequired: true,
  },
  {
    clauseCode: '9.2',
    clauseTitle: 'Internal audit',
    clauseTitleAr: 'التدقيق الداخلي',
    questionText:
      'Are internal OH&S audits scheduled based on risk, conducted by impartial auditors, and reported to relevant management?',
    questionTextAr:
      'هل يتم تخطيط عمليات التدقيق الداخلي بناءً على المخاطر وتنفيذها من قبل مدققين محايدين ورفع تقاريرها للإدارة المعنية؟',
    guidance: 'Review the annual audit schedule and auditor impartiality assignments.',
    guidanceAr: 'مراجعة جدول التدقيق السنوي والتحقق من استقلالية المدققين عن الأقسام المدققة.',
    sortOrder: 16,
    isRequired: true,
  },
  {
    clauseCode: '9.3',
    clauseTitle: 'Management review',
    clauseTitleAr: 'مراجعة الإدارة',
    questionText:
      'Does top management conduct planned management reviews covering incident trends, audit results, worker participation, and resource adequacy?',
    questionTextAr:
      'هل تعقد الإدارة العليا مراجعات دورية مخططة تشمل مؤشرات الحوادث ونتائج التدقيق ومشاركة العاملين وكفاية الموارد؟',
    guidance: 'Check signed management review minutes and action tracking from the past 12 months.',
    guidanceAr: 'فحص محاضر مراجعة الإدارة المعتمدة ومتابعة القرارات خلال آخر 12 شهراً.',
    sortOrder: 17,
    isRequired: true,
  },
  {
    clauseCode: '10.2',
    clauseTitle: 'Incident, nonconformity and corrective action',
    clauseTitleAr: 'الحوادث وعدم المطابقة والإجراءات التصحيحية',
    questionText:
      'Are workplace incidents, near-misses, and audit nonconformities investigated for root causes with verified corrective action effectiveness?',
    questionTextAr:
      'هل يتم التحقيق في الحوادث والوشيكة وحالات عدم المطابقة لتحديد الأسباب الجذرية والتحقق من فعالية الإجراءات التصحيحية؟',
    guidance: 'Trace 2 closed corrective actions from root-cause analysis to effectiveness verification.',
    guidanceAr: 'تتبّع حالتين مغلقتين من تحليل السبب الجذري حتى التحقق من فعالية الإجراء.',
    sortOrder: 18,
    isRequired: true,
  },
  {
    clauseCode: '10.3',
    clauseTitle: 'Continual improvement',
    clauseTitleAr: 'التحسين المستمر',
    questionText:
      'Is evidence available showing proactive improvements in OH&S ergonomics, hazard elimination, or safety culture based on audit and worker feedback?',
    questionTextAr:
      'هل تتوفر أدلة على تنفيذ تحسينات استباقية في بيئة العمل أو إزالة المخاطر أو تعزيز ثقافة السلامة بناءً على نتائج التدقيق ومقترحات العاملين؟',
    guidance: 'Review implemented Kaizen/safety improvement logs or engineering retrofit examples.',
    guidanceAr: 'مراجعة سجل مبادرات التحسين الوقائي أو التعديلات الهندسية المنفذة.',
    sortOrder: 19,
    isRequired: true,
  },
];

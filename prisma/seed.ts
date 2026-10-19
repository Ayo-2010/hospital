import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

/**
 * Development password. Override with SEED_PASSWORD (or change it after the
 * first sign-in) before this ever points at anything but a local database.
 */
const DEV_PASSWORD = process.env.SEED_PASSWORD ?? 'password123'

const DATABASE_URL = process.env.DATABASE_URL ?? ''

// ---------------------------------------------------------------------------
// Reference data
// ---------------------------------------------------------------------------

const ROLES: { name: string; description: string }[] = [
  { name: 'SUPER_ADMIN', description: 'Full system access' },
  { name: 'HOSPITAL_ADMIN', description: 'Hospital-wide operational access' },
  { name: 'MANAGEMENT', description: 'Executive management access' },
  { name: 'DOCTOR', description: 'Access to assigned patients and clinical information' },
  { name: 'SURGEON', description: 'Access to surgical patients and procedures' },
  { name: 'HEAD_OF_SURGERY', description: 'Access to surgery department operations' },
  { name: 'NURSE', description: 'Access to assigned wards/patients and nursing records' },
  { name: 'LAB_TECHNICIAN', description: 'Access to laboratory orders/results' },
  { name: 'RADIOLOGIST', description: 'Access to imaging orders/reports' },
  { name: 'PHARMACIST', description: 'Access to prescriptions and pharmacy operations' },
  { name: 'RECEPTIONIST', description: 'Appointments and patient registration' },
  { name: 'ACCOUNTANT', description: 'Billing and payments' },
  { name: 'PATIENT', description: 'Only access to own health information' },
]

/** [name, resource, action, description] */
const PERMISSIONS: [string, string, string, string][] = [
  ['patients.read', 'patients', 'read', 'View any patient record'],
  ['patients.create', 'patients', 'create', 'Register patients'],
  ['patients.update', 'patients', 'update', 'Update patient details'],
  ['patients.delete', 'patients', 'delete', 'Archive patient records'],
  ['appointments.read', 'appointments', 'read', 'View appointments'],
  ['appointments.read.all', 'appointments', 'read', 'View appointments across the whole hospital'],
  ['appointments.create', 'appointments', 'create', 'Book appointments'],
  ['appointments.update', 'appointments', 'update', 'Confirm and reschedule appointments'],
  ['appointments.cancel', 'appointments', 'cancel', 'Cancel appointments'],
  ['medical_records.read', 'medical_records', 'read', 'View medical records'],
  ['medical_records.create', 'medical_records', 'create', 'Write medical records'],
  ['medical_records.update', 'medical_records', 'update', 'Amend medical records'],
  ['prescriptions.read', 'prescriptions', 'read', 'View prescriptions'],
  ['prescriptions.create', 'prescriptions', 'create', 'Prescribe medicines'],
  ['prescriptions.dispense', 'prescriptions', 'dispense', 'Dispense prescriptions'],
  ['laboratory.read', 'laboratory', 'read', 'View laboratory data'],
  ['laboratory.create', 'laboratory', 'create', 'Create lab orders'],
  ['laboratory.update', 'laboratory', 'update', 'Update lab results'],
  ['radiology.read', 'radiology', 'read', 'View radiology data'],
  ['radiology.create', 'radiology', 'create', 'Create radiology orders'],
  ['radiology.update', 'radiology', 'update', 'Update radiology reports'],
  ['surgery.read', 'surgery', 'read', 'View surgery data'],
  ['surgery.create', 'surgery', 'create', 'Create surgical cases'],
  ['surgery.approve', 'surgery', 'approve', 'Approve surgical cases'],
  ['surgery.update', 'surgery', 'update', 'Update surgical cases'],
  ['surgery.complete', 'surgery', 'complete', 'Complete surgeries'],
  ['billing.read', 'billing', 'read', 'View billing data'],
  ['billing.create', 'billing', 'create', 'Create invoices'],
  ['billing.update', 'billing', 'update', 'Update invoices'],
  ['users.read', 'users', 'read', 'View user accounts'],
  ['users.create', 'users', 'create', 'Create user accounts'],
  ['users.update', 'users', 'update', 'Update user accounts'],
  ['users.delete', 'users', 'delete', 'Delete user accounts'],
]

const ALL = '*' as const

const READ_ONLY = PERMISSIONS.filter(([, , action]) => action === 'read').map(([name]) => name)

const CLINICAL: string[] = [
  'patients.read',
  'patients.update',
  'appointments.read',
  'appointments.create',
  'appointments.update',
  'medical_records.read',
  'medical_records.create',
  'medical_records.update',
  'prescriptions.read',
  'prescriptions.create',
  'laboratory.read',
  'laboratory.create',
  'radiology.read',
  'radiology.create',
]

const ROLE_PERMISSIONS: Record<string, typeof ALL | string[]> = {
  SUPER_ADMIN: ALL,
  HOSPITAL_ADMIN: PERMISSIONS.filter(([name]) => name !== 'users.delete').map(([name]) => name),
  MANAGEMENT: READ_ONLY,
  DOCTOR: CLINICAL,
  SURGEON: [...CLINICAL, 'surgery.read', 'surgery.create', 'surgery.update', 'surgery.complete'],
  HEAD_OF_SURGERY: [
    ...CLINICAL,
    'surgery.read',
    'surgery.create',
    'surgery.approve',
    'surgery.update',
    'surgery.complete',
  ],
  NURSE: [
    'patients.read',
    'patients.update',
    'appointments.read',
    'appointments.update',
    'medical_records.read',
    'medical_records.create',
    'prescriptions.read',
    'laboratory.read',
    'radiology.read',
  ],
  LAB_TECHNICIAN: ['patients.read', 'laboratory.read', 'laboratory.create', 'laboratory.update'],
  RADIOLOGIST: ['patients.read', 'radiology.read', 'radiology.create', 'radiology.update'],
  PHARMACIST: ['patients.read', 'prescriptions.read', 'prescriptions.dispense'],
  RECEPTIONIST: [
    'patients.read',
    'patients.create',
    'patients.update',
    'appointments.read',
    'appointments.read.all',
    'appointments.create',
    'appointments.update',
    'appointments.cancel',
    'billing.read',
  ],
  ACCOUNTANT: ['patients.read', 'billing.read', 'billing.create', 'billing.update'],
  PATIENT: [
    'appointments.read',
    'appointments.create',
    'appointments.cancel',
    'medical_records.read',
    'prescriptions.read',
    'laboratory.read',
    'radiology.read',
    'billing.read',
  ],
}

const VICTORIA_ISLAND = {
  location: '12 Adeola Odeku Street, Victoria Island, Lagos 101241',
  phone: '+2347045033528',
}
const IKOYI = {
  location: '24 Bourdillon Road, Suite 200, Ikoyi, Lagos 106104',
  phone: '+2347045033529',
}
const WELLNESS = {
  location: "8 Musa Yar'Adua Street, Victoria Island, Lagos 101241",
  phone: '+2347045033530',
}

const DEPARTMENTS: {
  slug: string
  name: string
  description: string
  location: string
  phone: string
}[] = [
  {
    slug: 'general-medicine',
    name: 'General Medicine',
    description: 'First point of contact for adults — assessment, diagnosis and ongoing care.',
    ...IKOYI,
  },
  {
    slug: 'pediatrics',
    name: 'Paediatrics',
    description: 'Care for infants, children and adolescents, including childhood asthma.',
    ...IKOYI,
  },
  {
    slug: 'obstetrics-gynecology',
    name: 'Obstetrics & Gynaecology',
    description: "Antenatal care, safe delivery and women's health across every stage of life.",
    ...VICTORIA_ISLAND,
  },
  {
    slug: 'psychiatry-psychology',
    name: 'Psychiatry & Psychology',
    description: 'Confidential mental health assessment, therapy and medication management.',
    ...WELLNESS,
  },
  {
    slug: 'cardiology',
    name: 'Cardiology',
    description: 'Heart screening, chest-pain assessment and long-term cardiac care.',
    ...VICTORIA_ISLAND,
  },
  {
    slug: 'orthopedics',
    name: 'Orthopaedics',
    description: 'Bone, joint and sports injury care, including joint replacement.',
    ...VICTORIA_ISLAND,
  },
  {
    slug: 'neurology',
    name: 'Neurology',
    description: 'Stroke, epilepsy and movement disorder services with rapid-access clinics.',
    ...VICTORIA_ISLAND,
  },
  {
    slug: 'dermatology',
    name: 'Dermatology',
    description: 'Diagnosis and treatment of skin, hair and nail conditions.',
    ...IKOYI,
  },
  {
    slug: 'surgery',
    name: 'Surgery',
    description: 'Elective and emergency surgery in our accredited operating theatres.',
    ...VICTORIA_ISLAND,
  },
  {
    slug: 'radiology',
    name: 'Radiology & Imaging',
    description: 'X-ray, ultrasound, CT and MRI with same-day reporting for urgent studies.',
    ...VICTORIA_ISLAND,
  },
  {
    slug: 'dentistry',
    name: 'Dentistry',
    description: 'Preventive dentistry, restorative work and oral surgery.',
    ...IKOYI,
  },
  {
    slug: 'ophthalmology',
    name: 'Ophthalmology',
    description: 'Eye examinations, cataract surgery and glaucoma monitoring.',
    ...IKOYI,
  },
  {
    slug: 'physiotherapy',
    name: 'Physiotherapy',
    description: 'Rehabilitation after injury, surgery and long-term conditions.',
    ...WELLNESS,
  },
  {
    slug: 'emergency-medicine',
    name: 'Emergency Medicine',
    description: '24-hour emergency department with resuscitation and observation beds.',
    ...VICTORIA_ISLAND,
  },
  {
    slug: 'oncology',
    name: 'Oncology',
    description: 'Cancer diagnosis, chemotherapy and survivorship follow-up.',
    ...VICTORIA_ISLAND,
  },
]

const DOCTORS: {
  firstName: string
  lastName: string
  specialty: string
  jobTitle: string
  department: string
  years: number
  fee: number
  gender: 'MALE' | 'FEMALE'
  bio: string
  role?: string
}[] = [
  {
    firstName: 'Adaeze',
    lastName: 'Nwosu',
    specialty: 'Cardiology',
    jobTitle: 'Consultant Cardiologist',
    department: 'cardiology',
    years: 15,
    fee: 35000,
    gender: 'FEMALE',
    bio: 'Specialises in interventional and preventive cardiology, with a focus on women\u2019s heart health.',
  },
  {
    firstName: 'Emeka',
    lastName: 'Nwankwo',
    specialty: 'Neurology',
    jobTitle: 'Consultant Neurologist',
    department: 'neurology',
    years: 12,
    fee: 38000,
    gender: 'MALE',
    bio: 'Treats stroke, epilepsy and movement disorders, and runs the rapid-access TIA clinic.',
  },
  {
    firstName: 'Fatima',
    lastName: 'Yusuf',
    specialty: 'Paediatrics',
    jobTitle: 'Consultant Paediatrician',
    department: 'pediatrics',
    years: 10,
    fee: 25000,
    gender: 'FEMALE',
    bio: 'Cares for children from birth through adolescence, with a special interest in childhood asthma.',
  },
  {
    firstName: 'Chinedu',
    lastName: 'Obiora',
    specialty: 'Orthopaedics',
    jobTitle: 'Consultant Orthopaedic Surgeon',
    department: 'orthopedics',
    years: 18,
    fee: 45000,
    gender: 'MALE',
    bio: 'Joint replacement and sports-injury surgery; leads the enhanced recovery programme.',
    role: 'SURGEON',
  },
  {
    firstName: 'Amina',
    lastName: 'Yakubu',
    specialty: 'Obstetrics & Gynaecology',
    jobTitle: 'Consultant Obstetrician & Gynaecologist',
    department: 'obstetrics-gynecology',
    years: 14,
    fee: 40000,
    gender: 'FEMALE',
    bio: 'Antenatal care and high-risk obstetrics, with a clinic for fibroids and endometriosis.',
  },
  {
    firstName: 'Olusegun',
    lastName: 'Adeyemi',
    specialty: 'Oncology',
    jobTitle: 'Consultant Oncologist',
    department: 'oncology',
    years: 20,
    fee: 50000,
    gender: 'MALE',
    bio: 'Medical oncology and chemotherapy, with a focus on breast and colorectal cancer.',
  },
  {
    firstName: 'Ngozi',
    lastName: 'Umeh',
    specialty: 'Dermatology',
    jobTitle: 'Consultant Dermatologist',
    department: 'dermatology',
    years: 11,
    fee: 30000,
    gender: 'FEMALE',
    bio: 'Treats eczema, psoriasis, acne and pigmentation disorders, including skin of colour.',
  },
  {
    firstName: 'Ibrahim',
    lastName: 'Danjuma',
    specialty: 'Radiology',
    jobTitle: 'Consultant Radiologist',
    department: 'radiology',
    years: 16,
    fee: 28000,
    gender: 'MALE',
    bio: 'Diagnostic and interventional imaging, with same-day reporting for urgent studies.',
  },
  {
    firstName: 'Bimpe',
    lastName: 'Adeyinka',
    specialty: 'Emergency Medicine',
    jobTitle: 'Consultant in Emergency Medicine',
    department: 'emergency-medicine',
    years: 13,
    fee: 30000,
    gender: 'FEMALE',
    bio: 'Leads the emergency department and the hospital\u2019s major trauma response.',
  },
  {
    firstName: 'Ikechukwu',
    lastName: 'Eze',
    specialty: 'General Medicine',
    jobTitle: 'Consultant Physician',
    department: 'general-medicine',
    years: 22,
    fee: 25000,
    gender: 'MALE',
    bio: 'General internal medicine, with clinics for hypertension, diabetes and chronic disease.',
  },
  {
    firstName: 'Halima',
    lastName: 'Sani',
    specialty: 'Paediatrics',
    jobTitle: 'Consultant Paediatrician',
    department: 'pediatrics',
    years: 9,
    fee: 25000,
    gender: 'FEMALE',
    bio: 'Neonatal care and childhood immunisation, and growth and development review.',
  },
  {
    firstName: 'Tunde',
    lastName: 'Balogun',
    specialty: 'Cardiology',
    jobTitle: 'Consultant Cardiologist',
    department: 'cardiology',
    years: 17,
    fee: 35000,
    gender: 'MALE',
    bio: 'Heart failure and arrhythmia management, and cardiac device follow-up.',
  },
]

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function upsertUser(email: string, data: {
  firstName: string
  lastName: string
  phone: string
  passwordHash: string
  roleId?: string
  middleName?: string
}) {
  return prisma.user.upsert({
    where: { email },
    update: {
      firstName: data.firstName,
      lastName: data.lastName,
      phone: data.phone,
    },
    create: {
      email,
      phone: data.phone,
      passwordHash: data.passwordHash,
      firstName: data.firstName,
      lastName: data.lastName,
      middleName: data.middleName,
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
      ...(data.roleId
        ? { roles: { create: [{ roleId: data.roleId }] } }
        : {}),
    },
  })
}

// ---------------------------------------------------------------------------

async function main() {
  const isLocalDatabase = /@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DATABASE_URL)

  if (!isLocalDatabase && process.env.SEED_ALLOW_REMOTE !== '1') {
    throw new Error(
      'Refusing to seed: DATABASE_URL does not point at localhost.\n' +
        'This seed creates accounts with a well-known development password.\n' +
        'Set SEED_ALLOW_REMOTE=1 (and SEED_PASSWORD) if you really mean it.',
    )
  }

  // --- roles ---------------------------------------------------------------
  const roleRows = await Promise.all(
    ROLES.map((role) =>
      prisma.role.upsert({
        where: { name: role.name },
        update: { description: role.description },
        create: role,
      }),
    ),
  )
  const roleId = new Map(roleRows.map((role) => [role.name, role.id]))

  // --- permissions ---------------------------------------------------------
  const permissionRows = await Promise.all(
    PERMISSIONS.map(([name, resource, action, description]) =>
      prisma.permission.upsert({
        where: { name },
        update: { resource, action, description },
        create: { name, resource, action, description },
      }),
    ),
  )
  const permissionId = new Map(permissionRows.map((permission) => [permission.name, permission.id]))
  const allPermissionNames = PERMISSIONS.map(([name]) => name)

  // --- role → permission ---------------------------------------------------
  for (const role of roleRows) {
    const granted = ROLE_PERMISSIONS[role.name] ?? []
    const names = granted === ALL ? allPermissionNames : granted
    const ids = names
      .map((name) => permissionId.get(name))
      .filter((id): id is string => Boolean(id))

    await prisma.rolePermission.deleteMany({
      where: { roleId: role.id, permissionId: { notIn: ids } },
    })

    if (ids.length) {
      await prisma.rolePermission.createMany({
        data: ids.map((permissionIdValue) => ({
          roleId: role.id,
          permissionId: permissionIdValue,
        })),
        skipDuplicates: true,
      })
    }
  }

  // --- departments ---------------------------------------------------------
  const departmentRows = await Promise.all(
    DEPARTMENTS.map((department) =>
      prisma.department.upsert({
        where: { slug: department.slug },
        update: {
          name: department.name,
          description: department.description,
          location: department.location,
          phone: department.phone,
          status: 'ACTIVE',
        },
        create: { ...department, status: 'ACTIVE' },
      }),
    ),
  )
  const departmentId = new Map(departmentRows.map((department) => [department.slug, department.id]))

  // --- clinicians ----------------------------------------------------------
  const passwordHash = await bcrypt.hash(DEV_PASSWORD, 12)
  let staffSequence = 0

  for (const [index, doctor] of DOCTORS.entries()) {
    const email = `${doctor.firstName}.${doctor.lastName}`.toLowerCase() + '@medcorehospital.com'
    const roleName = doctor.role ?? 'DOCTOR'
    const doctorDepartmentId = departmentId.get(doctor.department) ?? null

    const user = await upsertUser(email, {
      firstName: doctor.firstName,
      lastName: doctor.lastName,
      phone: `+2348050${String(10000 + index).padStart(5, '0')}`,
      passwordHash,
      roleId: roleId.get(roleName),
    })

    staffSequence += 1
    const staffNumber = `STF-${String(staffSequence).padStart(4, '0')}`

    const staff = await prisma.staff.upsert({
      where: { userId: user.id },
      update: {
        departmentId: doctorDepartmentId,
        jobTitle: doctor.jobTitle,
        employmentType: 'FULL_TIME',
        employmentStatus: 'ACTIVE',
      },
      create: {
        userId: user.id,
        departmentId: doctorDepartmentId,
        staffNumber,
        jobTitle: doctor.jobTitle,
        qualification: 'MBBS, FWACP',
        licenseNumber: `MDCN/R/${44000 + index * 137}`,
        employmentType: 'FULL_TIME',
        employmentStatus: 'ACTIVE',
        hireDate: new Date(new Date().getFullYear() - doctor.years, 0, 15),
      },
    })

    await prisma.doctor.upsert({
      where: { staffId: staff.id },
      update: {
        departmentId: doctorDepartmentId,
        specialization: doctor.specialty,
        yearsExperience: doctor.years,
        consultationFee: doctor.fee,
        isAvailable: true,
        bio: doctor.bio,
      },
      create: {
        staffId: staff.id,
        departmentId: doctorDepartmentId,
        specialization: doctor.specialty,
        yearsExperience: doctor.years,
        consultationFee: doctor.fee,
        isAvailable: true,
        bio: doctor.bio,
      },
    })
  }

  // --- signed-in accounts --------------------------------------------------
  const admin = await upsertUser('admin@hospital.com', {
    firstName: 'System',
    lastName: 'Administrator',
    phone: '+2347045033528',
    passwordHash,
    roleId: roleId.get('SUPER_ADMIN'),
  })

  const receptionist = await upsertUser('reception@medcorehospital.com', {
    firstName: 'Ifeoma',
    lastName: 'Chukwu',
    phone: '+2347045033531',
    passwordHash,
    roleId: roleId.get('RECEPTIONIST'),
  })

  const patientUser = await upsertUser('patient@medcorehospital.com', {
    firstName: 'Chioma',
    lastName: 'Okonkwo',
    phone: '+2348031234567',
    passwordHash,
    roleId: roleId.get('PATIENT'),
  })

  const patient = await prisma.patient.upsert({
    where: { userId: patientUser.id },
    update: {},
    create: {
      userId: patientUser.id,
      patientNumber: 'MC-2026-00001',
      firstName: 'Chioma',
      lastName: 'Okonkwo',
      dateOfBirth: new Date('1991-06-14T00:00:00Z'),
      gender: 'FEMALE',
      bloodGroup: 'O+',
      genotype: 'AA',
      phone: '+2348031234567',
      email: 'patient@medcorehospital.com',
      address: '18 Awolowo Road',
      city: 'Ikoyi',
      state: 'Lagos',
      country: 'Nigeria',
      status: 'ACTIVE',
    },
  })

  await prisma.emergencyContact.upsert({
    where: { id: '00000000-0000-4000-8000-000000000001' },
    update: {},
    create: {
      id: '00000000-0000-4000-8000-000000000001',
      patientId: patient.id,
      name: 'Ngozi Okonkwo',
      phone: '+2348031234568',
      relationship: 'Sister',
    },
  })

  // --- a little activity so the dashboards are not empty --------------------
  const existingAppointments = await prisma.appointment.count()
  if (existingAppointments === 0) {
    const cardiologist = await prisma.doctor.findFirst({
      where: { departmentId: departmentId.get('cardiology') },
      select: { id: true, departmentId: true },
    })
    const physician = await prisma.doctor.findFirst({
      where: { departmentId: departmentId.get('general-medicine') },
      select: { id: true, departmentId: true },
    })

    const startOfTomorrow = new Date()
    startOfTomorrow.setDate(startOfTomorrow.getDate() + 1)
    startOfTomorrow.setHours(9, 0, 0, 0)

    const startOfNextWeek = new Date()
    startOfNextWeek.setDate(startOfNextWeek.getDate() + 7)
    startOfNextWeek.setHours(14, 0, 0, 0)

    if (cardiologist) {
      await prisma.appointment.create({
        data: {
          appointmentNumber: 'APT-DEMO-0001',
          patientId: patient.id,
          doctorId: cardiologist.id,
          departmentId: cardiologist.departmentId ?? departmentId.get('cardiology')!,
          appointmentType: 'IN_PERSON',
          scheduledStart: startOfTomorrow,
          scheduledEnd: new Date(startOfTomorrow.getTime() + 30 * 60_000),
          reason: 'Palpitations and occasional chest tightness on exertion.',
          status: 'CONFIRMED',
        },
      })
    }

    if (physician) {
      await prisma.appointment.create({
        data: {
          appointmentNumber: 'APT-DEMO-0002',
          patientId: patient.id,
          doctorId: physician.id,
          departmentId: physician.departmentId ?? departmentId.get('general-medicine')!,
          appointmentType: 'FOLLOW_UP',
          scheduledStart: startOfNextWeek,
          scheduledEnd: new Date(startOfNextWeek.getTime() + 30 * 60_000),
          reason: 'Annual health screening and blood pressure review.',
          status: 'PENDING',
        },
      })
    }
  }

  const counts = {
    roles: await prisma.role.count(),
    permissions: await prisma.permission.count(),
    rolePermissions: await prisma.rolePermission.count(),
    departments: await prisma.department.count(),
    doctors: await prisma.doctor.count(),
    patients: await prisma.patient.count(),
    appointments: await prisma.appointment.count(),
  }

  console.log('Seed complete.\n')
  console.table(counts)
  console.log(`
Sign in with any of these (password: ${DEV_PASSWORD})

  super admin   admin@hospital.com
  reception     reception@medcorehospital.com
  patient       patient@medcorehospital.com
  clinician     adaeze.nwosu@medcorehospital.com   (firstname.lastname for the rest)

The seeded password is a development default. Change it, or set SEED_PASSWORD,
before this database holds anything real.
`)

  void admin
  void receptionist
}

main()
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })

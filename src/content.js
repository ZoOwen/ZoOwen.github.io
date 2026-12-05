// Semua isi portofolio ada di sini. Sumber: https://zoowen.github.io/

export const profile = {
  name: 'Raif Fahmi',
  role: 'Software Engineer',
  tagline: 'Membangun aplikasi web full-stack, dari backend sampai tampilan.',
};

export const sections = {
  about: {
    title: 'Tentang Saya',
    place: 'Pos Ronda',
    body: [
      'Saya Raif, Software Engineer lulusan S1 Teknik Informatika UNIKOM di Bandung.',
      'Saya terbiasa mengerjakan aplikasi dari backend sampai frontend, dan sedang mendalami Web3 serta AI automation.',
    ],
  },
  projects: {
    title: 'Proyek',
    place: 'Warung',
    items: [
      {
        title: 'Rage Range',
        year: '2026',
        desc: 'Game tembak-tembakan first-person di browser buat lampiasin kesel: pasang foto di target, tembak pakai pistol, SMG, shotgun, atau sniper, lempar granat, dan teriak lewat tombol trash talk.',
        tags: ['Game 3D', 'First-Person', 'HTML5', 'Browser'],
        links: [{ label: 'Main di itch.io', href: 'https://szene.itch.io/rage-range' }],
      },
      {
        title: "It's Saturdate",
        year: '',
        desc: 'Website 3D interaktif untuk penyewaan alat piknik. Pelanggan menjelajahi paket dalam scene 3D lalu memesan lewat WhatsApp. Skripsi S1, beta testing 94,67% (Sangat Layak).',
        tags: ['Next.js', 'React Three Fiber', 'Three.js', 'Tailwind CSS'],
        links: [{ label: 'Demo', href: 'https://itssaturdate.my.id/' }],
      },
      {
        title: 'DailyQuest',
        year: '',
        desc: 'Aplikasi full-stack untuk pemberi kerja dan pencari kerja.',
        tags: ['Next.js', 'TypeScript', 'Node.js', 'Tailwind CSS'],
        links: [{ label: 'Repo', href: 'https://github.com/ZoOwen/dailyquest-client' }],
      },
      {
        title: 'Churn Analytics Dashboard',
        year: '',
        desc: 'Dashboard analitik customer churn untuk industri telekomunikasi, dengan visualisasi data interaktif.',
        tags: ['Laravel', 'PHP', 'Blade', 'MySQL'],
        links: [{ label: 'Repo', href: 'https://github.com/ZoOwen/churn-dashboard-project-sains-data' }],
      },
      {
        title: 'Resep Kita',
        year: '',
        desc: 'Platform berbagi resep dengan backend Laravel dan frontend Astro, lengkap dengan CRUD dan REST API.',
        tags: ['Laravel', 'Astro', 'TypeScript', 'SCSS'],
        links: [{ label: 'Repo', href: 'https://github.com/ZoOwen/resep-kita' }],
      },
      {
        title: 'MERN Blog Platform',
        year: '',
        desc: 'CMS blog dengan API Express + MongoDB, panel admin React, dan frontend publik Next.js.',
        tags: ['MongoDB', 'Express', 'React', 'Next.js', 'JWT'],
        links: [
          { label: 'Demo', href: 'https://raif-my-blog.vercel.app/blog' },
          { label: 'Repo', href: 'https://github.com/ZoOwen' },
        ],
      },
      {
        title: 'Sore di Kampung',
        year: '2026',
        desc: 'Portofolio interaktif ini: kampung Indonesia procedural dengan shader rumput, karakter yang bisa dijalankan, dan panel portofolio.',
        tags: ['Three.js', 'GLSL', 'Vite'],
        links: [],
      },
    ],
  },
  skills: {
    title: 'Keahlian',
    place: 'Lapangan',
    groups: [
      { name: 'Backend', items: ['Go', 'Node.js', 'Express', 'PHP', 'Laravel'] },
      { name: 'Frontend', items: ['JavaScript', 'TypeScript', 'React', 'Next.js', 'Astro', 'Tailwind CSS', 'Three.js'] },
      { name: 'Database', items: ['PostgreSQL', 'MySQL', 'MongoDB', 'Redis'] },
      { name: 'Tools', items: ['Git', 'Docker', 'Vercel', 'Postman', 'Linux'] },
    ],
  },
  contact: {
    title: 'Kontak',
    place: 'Kotak Pos',
    body: 'Mau kerja sama atau sekadar ngobrol? Kirim surat lewat salah satu jalur ini.',
    links: [
      { label: 'Email', value: 'rraiffahmi@gmail.com', href: 'mailto:rraiffahmi@gmail.com' },
      { label: 'GitHub', value: 'github.com/ZoOwen', href: 'https://github.com/ZoOwen' },
      { label: 'LinkedIn', value: 'linkedin.com/in/raif-fahmi', href: 'https://www.linkedin.com/in/raif-fahmi-857239196' },
      { label: 'Blog', value: 'raif-my-blog.vercel.app', href: 'https://raif-my-blog.vercel.app/blog' },
    ],
  },
};

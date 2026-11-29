/**
 * ═══════════════════════════════════════════════════════════════════
 * templeEventsStore.js
 * Persistent storage for HCC Temple Event Templates, Published Flyers,
 * Website Sync state, and WhatsApp Publisher settings.
 * Stored in Supabase `pickleball_settings` (key: `hcc_event_publisher_state`)
 * with local file fallback so users can add, edit, or remove templates
 * and events anytime.
 * ═══════════════════════════════════════════════════════════════════
 */

import fs from 'fs/promises';
import path from 'path';

const STATE_KEY = 'hcc_event_publisher_state';
const LOCAL_FALLBACK_PATH = path.join(process.cwd(), 'data', 'event_publisher_state.json');

export const DEFAULT_TEMPLATES = [
  {
    id: 'satyanarayan-katha',
    title: 'Shree Satyanarayan Katha',
    category: 'Monthly Pujas',
    subtitle: 'All are cordially invited to',
    shloka: 'Om Namo Bhagavate Vasudevaya',
    deityImage: '/temple-assets/satyanarayan.png',
    theme: 'auto-poster',
    defaultStartTime: '17:00',
    defaultEndTime: '20:00',
    defaultTimings: [
      { label: 'Puja', time: '5:00 PM' },
      { label: 'Katha', time: '6:00 PM' },
      { label: 'Aarti', time: '7:00 PM' },
      { label: 'Followed by Mahaprasad', time: '' },
    ],
    defaultSponsorMode: 'main_and_additional',
    defaultMainSponsor: '',
    defaultAdditionalSponsors: [],
    priestContact: 'Call Mauniji (865-300-3857) / Durgaji (865-773-5396)',
    notes: 'Full Moon (Purnima) Monthly Katha & Mahaprasad',
  },
  {
    id: 'balaji-abhishekam',
    title: 'Balaji & Mahalakshmi Abhishekam',
    category: 'Monthly Pujas',
    subtitle: 'All are cordially invited to',
    shloka: 'Om Namo Venkatesaya',
    deityImage: '/temple-assets/balaji.png',
    theme: 'auto-poster',
    defaultStartTime: '09:00',
    defaultEndTime: '13:00',
    defaultTimings: [
      { label: 'Puja & Abhishekam', time: '9:00 AM - 12:00 PM' },
      { label: 'Aarti', time: '12:00 PM' },
      { label: 'Followed by Mahaprasad', time: '' },
    ],
    defaultSponsorMode: 'list',
    defaultMainSponsor: '',
    defaultAdditionalSponsors: [],
    priestContact: 'Call Mauniji (865-300-3857) / Durgaji (865-773-5396)',
    notes: 'Monthly third Saturday Balaji & Mahalakshmi Abhishekam',
  },
  {
    id: 'monthly-havan',
    title: 'Monthly Havan',
    category: 'Monthly Pujas',
    subtitle: 'All are cordially invited to',
    shloka: 'Om Agnaye Swaha',
    deityImage: '/temple-assets/havan.png',
    theme: 'auto-poster',
    defaultStartTime: '10:30',
    defaultEndTime: '13:00',
    defaultTimings: [
      { label: 'Havan Time', time: '10:30 AM - 12:00 PM' },
      { label: 'Aarti', time: '12:00 PM' },
      { label: 'Followed by Mahaprasad', time: '' },
    ],
    defaultSponsorMode: 'needed',
    defaultMainSponsor: '',
    defaultAdditionalSponsors: [],
    priestContact: 'Call Mauniji (865-300-3857) / Durgaji (865-773-5396)',
    notes: 'First Sunday Monthly Havan',
  },
  {
    id: 'masik-sravana-archana',
    title: 'Masik Sravana Nakshatra Archana',
    category: 'Monthly Pujas',
    subtitle: 'Personal or Family Archana on the Divine Birth Star of Bhagwan Vishnu',
    shloka: 'Om Namo Narayana',
    deityImage: '/temple-assets/balaji.png',
    theme: 'auto-poster',
    defaultStartTime: '09:30',
    defaultEndTime: '12:00',
    defaultTimings: [
      { label: 'Sankalpam & Archana', time: '9:30 AM' },
      { label: 'Vishnu Sahasranama Parayanam', time: '10:30 AM' },
      { label: 'Maha Mangala Aarti', time: '11:30 AM' },
      { label: 'Sponsorship: $11 per Family Archana', time: '' },
    ],
    defaultSponsorMode: 'list',
    defaultMainSponsor: 'Sponsorship: $11 per Archana',
    defaultAdditionalSponsors: [],
    priestContact: 'Contact Mauniji: (865) 300-3857',
    notes: 'Monthly Sravana Nakshatra Archana',
  },
  {
    id: 'tulsi-vivah',
    title: 'Tulsi Vivah',
    category: 'Annual Festivals',
    subtitle: 'Join us for the Divine Union of Mata Tulsi & Lord Vishnu',
    shloka: 'Om Tulasyai Namaha',
    deityImage: '/temple-assets/tulsi_vivah.png',
    theme: 'auto-poster',
    defaultStartTime: '14:00',
    defaultEndTime: '20:30',
    defaultTimings: [
      { label: 'Grah Shanti', time: '2:00 PM' },
      { label: 'Jaan Agaman', time: '4:30 PM' },
      { label: 'Hastmelap', time: '6:00 PM' },
      { label: 'Mahaprasad', time: '7:30 PM' },
    ],
    defaultSponsorMode: 'main_and_additional',
    defaultMainSponsor: 'HCC Trustees and Executive Committee Members',
    defaultAdditionalSponsors: [],
    priestContact: 'Call Mauniji (865-300-3857) / Durgaji (865-773-5396)',
    notes: 'Annual Tulsi Vivah Ceremony',
  },
  {
    id: 'jalaram-jayanti',
    title: 'Jalaram Jayanti Bhajans',
    category: 'Annual Festivals',
    subtitle: 'All are cordially invited to',
    shloka: 'Jai Jalaram Bapa',
    deityImage: '/temple-assets/satyanarayan.png',
    theme: 'auto-poster',
    defaultStartTime: '16:30',
    defaultEndTime: '20:00',
    defaultTimings: [
      { label: 'Bhajans', time: '4:30 PM - 6:30 PM' },
      { label: 'Aarti', time: '7:00 PM' },
      { label: 'Followed by Mahaprasad', time: '' },
    ],
    defaultSponsorMode: 'list',
    defaultMainSponsor: '',
    defaultAdditionalSponsors: [],
    priestContact: 'Call Mauniji (865-300-3857) / Durgaji (865-773-5396)',
    notes: 'Jalaram Bapa Jayanti Bhajan Sandhya & Mahaprasad',
  },
  {
    id: 'maha-shivratri',
    title: 'Maha Shivratri Celebration',
    category: 'Annual Festivals',
    subtitle: 'All are cordially invited to',
    shloka: 'Om Namah Shivaya',
    deityImage: '/temple-assets/shivratri.png',
    theme: 'auto-poster',
    defaultStartTime: '16:00',
    defaultEndTime: '20:30',
    defaultTimings: [
      { label: 'Shiva Puja & Rudrabhishekam', time: '4:00 PM' },
      { label: 'Bhajan', time: '6:00 PM' },
      { label: 'Aarti', time: '7:00 PM' },
      { label: 'Followed by Mahaprasad', time: '' },
    ],
    defaultSponsorMode: 'needed',
    defaultMainSponsor: '',
    defaultAdditionalSponsors: [],
    priestContact: 'Call Mauniji (865-300-3857) / Durgaji (865-773-5396)',
    notes: 'Maha Shivratri Puja, Abhishekam & Bhajans',
  },
  {
    id: 'holika-dahan',
    title: 'Holika Dahan',
    category: 'Annual Festivals',
    subtitle: 'All are cordially invited to',
    shloka: 'Festival of Colors & Devotion',
    deityImage: '/temple-assets/holi.png',
    theme: 'auto-poster',
    defaultStartTime: '18:00',
    defaultEndTime: '20:30',
    defaultTimings: [
      { label: 'Holika Puja', time: '6:00 PM' },
      { label: 'Holika Dahan', time: '6:30 PM' },
      { label: 'Aarti', time: '7:00 PM' },
      { label: 'Followed by Mahaprasad', time: '' },
    ],
    defaultSponsorMode: 'needed',
    defaultMainSponsor: '',
    defaultAdditionalSponsors: [],
    priestContact: 'Call Mauniji (865-300-3857) / Durgaji (865-773-5396)',
    notes: 'Holika Puja & Dahan Celebration',
  },
  {
    id: 'umiya-mata-kadva-patidar',
    title: 'Shree Umiya Mata Puja',
    category: 'Community Pujas',
    subtitle: 'All are cordially invited to',
    shloka: 'Jai Umiya Maa',
    deityImage: '/temple-assets/umiya_mata.png',
    theme: 'auto-poster',
    defaultStartTime: '15:00',
    defaultEndTime: '20:00',
    defaultTimings: [
      { label: 'Mataji Puja', time: '3:00 PM' },
      { label: 'Bhajan & Garba', time: '4:30 PM' },
      { label: 'Aarti', time: '7:00 PM' },
      { label: 'Followed by Mahaprasad', time: '' },
    ],
    defaultSponsorMode: 'list',
    defaultMainSponsor: 'Kadva Patidar Samaj Families',
    defaultAdditionalSponsors: [],
    priestContact: 'Call Mauniji (865-300-3857) / Durgaji (865-773-5396)',
    notes: 'Shree Umiya Mata Puja & Samaj Celebration',
  },
  {
    id: 'shreenathji-kirtan',
    title: 'Shreenathji Bhajan & Kirtan',
    category: 'Community Pujas',
    subtitle: 'All are cordially invited to',
    shloka: 'Shree Krishna Sharanam Mamah',
    deityImage: '/temple-assets/shreenathji.png',
    theme: 'auto-poster',
    defaultStartTime: '16:30',
    defaultEndTime: '20:00',
    defaultTimings: [
      { label: 'Bhajan & Kirtan', time: '4:30 PM - 6:30 PM' },
      { label: 'Aarti', time: '7:00 PM' },
      { label: 'Followed by Mahaprasad', time: '' },
    ],
    defaultSponsorMode: 'list',
    defaultMainSponsor: '',
    defaultAdditionalSponsors: [],
    priestContact: 'Call Mauniji (865-300-3857) / Durgaji (865-773-5396)',
    notes: 'Shreenathji Bhajan, Kirtan & Mahaprasad',
  },
  {
    id: 'ganesh-chaturthi',
    title: 'Ganesh Chaturthi Celebration',
    category: 'Annual Festivals',
    subtitle: 'All are cordially invited to',
    shloka: 'Om Gan Ganpataye Namaha',
    deityImage: '/temple-assets/ganesh.png',
    theme: 'auto-poster',
    defaultStartTime: '10:00',
    defaultEndTime: '13:30',
    defaultTimings: [
      { label: 'Ganesh Sthapana & Puja', time: '10:00 AM' },
      { label: 'Abhishekam & Atharvashirsha', time: '11:00 AM' },
      { label: 'Maha Aarti', time: '12:00 PM' },
      { label: 'Followed by Mahaprasad', time: '' },
    ],
    defaultSponsorMode: 'needed',
    defaultMainSponsor: '',
    defaultAdditionalSponsors: [],
    priestContact: 'Call Mauniji (865-300-3857) / Durgaji (865-773-5396)',
    notes: 'Ganesh Chaturthi Puja & Visarjan',
  },
  {
    id: 'mandir-anniversary',
    title: 'Mandir Anniversary & Havan',
    category: 'Annual Festivals',
    subtitle: 'Celebrating Our Sacred Temple Anniversary',
    shloka: 'Sarve Bhavantu Sukhinah',
    deityImage: '/temple-assets/anniversary.png',
    theme: 'auto-poster',
    defaultStartTime: '10:00',
    defaultEndTime: '13:30',
    defaultTimings: [
      { label: 'Ganesh Puja & Punyahavachanam', time: '10:00 AM' },
      { label: 'Maha Havan', time: '10:45 AM' },
      { label: 'Purnahuti & Aarti', time: '12:00 PM' },
      { label: 'Followed by Mahaprasad', time: '' },
    ],
    defaultSponsorMode: 'list',
    defaultMainSponsor: '',
    defaultAdditionalSponsors: [],
    priestContact: 'Call Mauniji (865-300-3857) / Durgaji (865-773-5396)',
    notes: 'Annual HCC Mandir Foundation Anniversary',
  },
  {
    id: 'murti-patotsav',
    title: 'Annual Murti Patotsav',
    category: 'Annual Festivals',
    subtitle: 'All are cordially invited to',
    shloka: 'Divine Prana Pratishtha Anniversary',
    deityImage: '/temple-assets/patotsav.png',
    theme: 'auto-poster',
    defaultStartTime: '09:30',
    defaultEndTime: '13:30',
    defaultTimings: [
      { label: 'Maha Abhishekam', time: '9:30 AM' },
      { label: 'Shringar & Archana', time: '11:00 AM' },
      { label: 'Maha Aarti', time: '12:00 PM' },
      { label: 'Followed by Mahaprasad', time: '' },
    ],
    defaultSponsorMode: 'needed',
    defaultMainSponsor: '',
    defaultAdditionalSponsors: [],
    priestContact: 'Call Mauniji (865-300-3857) / Durgaji (865-773-5396)',
    notes: 'Annual Murti Patotsav Ceremony',
  },
  {
    id: 'ugadi-gudi-padwa',
    title: 'Ugadi / Gudi Padwa / Chaitra Navratri',
    category: 'Annual Festivals',
    subtitle: 'Hindu New Year Celebration',
    shloka: 'Shubha_Kruth Samvatsara Subhakankshalu',
    deityImage: '/temple-assets/ugadi.png',
    theme: 'auto-poster',
    defaultStartTime: '10:00',
    defaultEndTime: '13:00',
    defaultTimings: [
      { label: 'Kalasha Sthapana & Puja', time: '10:00 AM' },
      { label: 'Panchanga Sravanam', time: '11:15 AM' },
      { label: 'Aarti', time: '12:00 PM' },
      { label: 'Followed by Ugadi Pachadi & Mahaprasad', time: '' },
    ],
    defaultSponsorMode: 'needed',
    defaultMainSponsor: '',
    defaultAdditionalSponsors: [],
    priestContact: 'Call Mauniji (865-300-3857) / Durgaji (865-773-5396)',
    notes: 'Ugadi / Gudi Padwa New Year Puja',
  },
  {
    id: 'gita-jayanti',
    title: 'Gita Jayanti Celebration',
    category: 'Annual Festivals',
    subtitle: 'All are cordially invited to',
    shloka: 'Yada Yada Hi Dharmasya Glanir Bhavati Bharata',
    deityImage: '/temple-assets/gita_jayanti.png',
    theme: 'auto-poster',
    defaultStartTime: '10:00',
    defaultEndTime: '13:00',
    defaultTimings: [
      { label: 'Krishna Puja', time: '10:00 AM' },
      { label: 'Sampoorna Bhagavad Gita Parayanam', time: '10:30 AM - 12:00 PM' },
      { label: 'Aarti', time: '12:00 PM' },
      { label: 'Followed by Mahaprasad', time: '' },
    ],
    defaultSponsorMode: 'needed',
    defaultMainSponsor: '',
    defaultAdditionalSponsors: [],
    priestContact: 'Call Mauniji (865-300-3857) / Durgaji (865-773-5396)',
    notes: 'Gita Jayanti Parayanam & Puja',
  },
  {
    id: 'vijaya-dashami-dussehra',
    title: 'Vijaya Dashami / Dussehra Puja',
    category: 'Annual Festivals',
    subtitle: 'All are cordially invited to',
    shloka: 'Om Aim Hreem Kleem Chamundaye Vichche',
    deityImage: '/temple-assets/dussehra.png',
    theme: 'auto-poster',
    defaultStartTime: '17:30',
    defaultEndTime: '20:30',
    defaultTimings: [
      { label: 'Devi Aparajita & Shami Puja', time: '5:30 PM' },
      { label: 'Vidyarambham (Aksharabhyasam)', time: '6:15 PM' },
      { label: 'Maha Aarti', time: '7:00 PM' },
      { label: 'Followed by Mahaprasad', time: '' },
    ],
    defaultSponsorMode: 'needed',
    defaultMainSponsor: '',
    defaultAdditionalSponsors: [],
    priestContact: 'Call Mauniji (865-300-3857) / Durgaji (865-773-5396)',
    notes: 'Vijaya Dashami / Dussehra Celebration',
  },
  {
    id: 'diwali-sharda-laxmi-puja',
    title: 'Diwali Sharda / Laxmi Puja',
    category: 'Annual Festivals',
    subtitle: 'Festival of Lights & Prosperity',
    shloka: 'Om Shreem Mahalakshmyai Namaha',
    deityImage: '/temple-assets/laxmi_puja.png',
    theme: 'auto-poster',
    defaultStartTime: '17:30',
    defaultEndTime: '20:30',
    defaultTimings: [
      { label: 'Laxmi & Chopda (Sharda) Puja', time: '5:30 PM' },
      { label: 'Maha Aarti', time: '7:00 PM' },
      { label: 'Followed by Mahaprasad', time: '' },
    ],
    defaultSponsorMode: 'needed',
    defaultMainSponsor: '',
    defaultAdditionalSponsors: [],
    priestContact: 'Call Mauniji (865-300-3857) / Durgaji (865-773-5396)',
    notes: 'Diwali Mahalakshmi & Sharda Chopda Puja',
  },
  {
    id: 'sharad-purnima-garba',
    title: 'Sharad Purnima & Raas Garba',
    category: 'Annual Festivals',
    subtitle: 'All are cordially invited to',
    shloka: 'Traditional Raas Garba & Doodh Poha Prasad',
    deityImage: '/temple-assets/sharad_purnima.png',
    theme: 'auto-poster',
    defaultStartTime: '19:00',
    defaultEndTime: '23:00',
    defaultTimings: [
      { label: 'Mataji Aarti', time: '7:30 PM' },
      { label: 'Raas & Garba', time: '8:00 PM - 11:00 PM' },
      { label: 'Doodh Poha & Prasad', time: '10:00 PM' },
    ],
    defaultSponsorMode: 'needed',
    defaultMainSponsor: '',
    defaultAdditionalSponsors: [],
    priestContact: 'Call Mauniji (865-300-3857) / Durgaji (865-773-5396)',
    notes: 'Sharad Purnima Raas Garba Celebration',
  },
  {
    id: 'durga-ashtami-havan',
    title: 'Navratri Durga Ashtami Havan',
    category: 'Annual Festivals',
    subtitle: 'All are cordially invited to',
    shloka: 'Ya Devi Sarvabhuteshu Shakti Rupena Samsthita',
    deityImage: '/temple-assets/durga_ashtami.png',
    theme: 'auto-poster',
    defaultStartTime: '17:00',
    defaultEndTime: '20:30',
    defaultTimings: [
      { label: 'Durga Ashtami Puja & Chandi Havan', time: '5:00 PM' },
      { label: 'Purnahuti & Maha Aarti', time: '7:00 PM' },
      { label: 'Followed by Mahaprasad', time: '' },
    ],
    defaultSponsorMode: 'needed',
    defaultMainSponsor: '',
    defaultAdditionalSponsors: [],
    priestContact: 'Call Mauniji (865-300-3857) / Durgaji (865-773-5396)',
    notes: 'Navratri Ashtami Havan & Maha Aarti',
  },
  {
    id: 'navratri-garba',
    title: 'Navratri Garba Mahotsav',
    category: 'Annual Festivals',
    subtitle: 'Join Us for Sacred Garba, Dandiya Raas & Aarti',
    shloka: 'Jai Ambe Gauri',
    deityImage: '/temple-assets/navratri_garba.png',
    theme: 'auto-poster',
    defaultStartTime: '19:30',
    defaultEndTime: '23:30',
    defaultTimings: [
      { label: 'Garba Begins', time: '7:30 PM' },
      { label: 'Mataji Maha Aarti', time: '9:30 PM' },
      { label: 'Dandiya Raas', time: '10:00 PM - 11:30 PM' },
    ],
    defaultSponsorMode: 'list',
    defaultMainSponsor: '',
    defaultAdditionalSponsors: [],
    priestContact: 'Call Mauniji (865-300-3857) / Durgaji (865-773-5396)',
    notes: 'Navratri Weekend Garba & Dandiya Raas',
  },
  {
    id: 'govardhan-puja-annakut',
    title: 'Govardhan Puja & Annakut Darshan',
    category: 'Annual Festivals',
    subtitle: 'Nutan Varsh & Annakut Mahaotsav',
    shloka: 'Shree Govardhaneshwaraya Namaha',
    deityImage: '/temple-assets/annakut.png',
    theme: 'auto-poster',
    defaultStartTime: '11:00',
    defaultEndTime: '14:30',
    defaultTimings: [
      { label: 'Govardhan Puja', time: '11:00 AM' },
      { label: 'Annakut Darshan Opens', time: '11:30 AM' },
      { label: 'Maha Aarti', time: '12:30 PM' },
      { label: 'Followed by Annakut Mahaprasad', time: '' },
    ],
    defaultSponsorMode: 'list',
    defaultMainSponsor: '',
    defaultAdditionalSponsors: [],
    priestContact: 'Call Mauniji (865-300-3857) / Durgaji (865-773-5396)',
    notes: 'Annakut Darshan & New Year Celebration',
  },
  {
    id: 'ram-navami',
    title: 'Shree Ram Navami Celebration',
    category: 'Annual Festivals',
    subtitle: 'All are cordially invited to',
    shloka: 'Shree Ram Jai Ram Jai Jai Ram',
    deityImage: '/temple-assets/ram_navami.png',
    theme: 'auto-poster',
    defaultStartTime: '10:30',
    defaultEndTime: '13:30',
    defaultTimings: [
      { label: 'Shree Ram Puja & Abhishekam', time: '10:30 AM' },
      { label: 'Ram Janmotsav & Bhajans', time: '11:30 AM' },
      { label: 'Maha Aarti', time: '12:00 PM' },
      { label: 'Followed by Mahaprasad', time: '' },
    ],
    defaultSponsorMode: 'needed',
    defaultMainSponsor: '',
    defaultAdditionalSponsors: [],
    priestContact: 'Call Mauniji (865-300-3857) / Durgaji (865-773-5396)',
    notes: 'Shree Ram Navami Janmotsav',
  },
  {
    id: 'sita-rama-kalyanam',
    title: 'Shree Sita Rama Kalyanam',
    category: 'Annual Festivals',
    subtitle: 'Divine Celestial Wedding Ceremony',
    shloka: 'Mangalam Kosalendraya Mahaniya Gunatmane',
    deityImage: '/temple-assets/ram_sita_kalyanam.png',
    theme: 'auto-poster',
    defaultStartTime: '09:30',
    defaultEndTime: '13:30',
    defaultTimings: [
      { label: 'Sankalpam & Vishwaksena Puja', time: '9:30 AM' },
      { label: 'Sita Rama Kalyana Mahotsavam', time: '10:15 AM - 12:15 PM' },
      { label: 'Maha Mangala Aarti', time: '12:15 PM' },
      { label: 'Followed by Kalyana Bhojanam (Mahaprasad)', time: '' },
    ],
    defaultSponsorMode: 'list',
    defaultMainSponsor: '',
    defaultAdditionalSponsors: [],
    priestContact: 'Call Mauniji (865-300-3857) / Durgaji (865-773-5396)',
    notes: 'Annual Sita Rama Kalyanam Ceremony',
  },
  {
    id: 'nutan-varsh-abhinandan',
    title: 'Nutan Varsh Abhinandan',
    category: 'Festival Greetings',
    subtitle: 'Best Wishes for a Happy, Prosperous & Spiritual New Year',
    shloka: 'Nutan Varshabhinandan to the Entire HCC Family',
    deityImage: '/temple-assets/annakut.png',
    theme: 'auto-poster',
    defaultStartTime: '09:00',
    defaultEndTime: '20:00',
    defaultTimings: [
      { label: 'Morning Darshan & Mangala Aarti', time: '9:00 AM' },
      { label: 'Annakut Darshan', time: '11:30 AM' },
      { label: 'Evening Sandhya Aarti', time: '7:00 PM' },
    ],
    defaultSponsorMode: 'main_and_additional',
    defaultMainSponsor: 'HCC Knoxville Trustees & Executive Committee',
    defaultAdditionalSponsors: [],
    priestContact: '8580 Hickory Creek Road, Lenoir City, TN 37771',
    notes: 'New Year Greeting & Temple Darshan Schedule',
  },
  {
    id: 'diwali-cultural-dinner',
    title: 'Diwali Cultural Show & Dinner',
    category: 'Annual Festivals',
    subtitle: 'HCC Annual Community Diwali Celebration',
    shloka: 'Tamaso Ma Jyotirgamaya',
    deityImage: '/temple-assets/laxmi_puja.png',
    theme: 'auto-poster',
    defaultStartTime: '16:00',
    defaultEndTime: '21:30',
    defaultTimings: [
      { label: 'Social Hour & Appetizers', time: '4:00 PM' },
      { label: 'Cultural Performances', time: '5:00 PM - 7:30 PM' },
      { label: 'Grand Diwali Dinner', time: '7:30 PM' },
    ],
    defaultSponsorMode: 'list',
    defaultMainSponsor: 'HCC Executive Committee & Volunteers',
    defaultAdditionalSponsors: [],
    priestContact: '8580 Hickory Creek Road, Lenoir City, TN 37771',
    notes: 'Annual Diwali Cultural Program & Community Dinner',
  },
];

function getDefaultState() {
  return {
    settings: {
      whatsappAutoPostEnabled: false,
      defaultGroupJid: '',
      defaultGroupName: 'HCC Mandir Announcements',
      postToWhatsappStatus: false,
      defaultTheme: 'auto-poster',
      updatedAt: new Date().toISOString(),
    },
    templates: DEFAULT_TEMPLATES,
    savedEvents: [],
  };
}

function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_ANON_KEY;
  return { url, key };
}

function normalizeLoadedTemplates(list) {
  const legacyThemes = new Set(['royal-maroon', 'saffron-gold', 'festive-garland', 'ivory-heritage']);
  return list.map((t) => ({
    ...t,
    theme: !t.theme || legacyThemes.has(t.theme) ? 'auto-poster' : t.theme,
  }));
}

export async function getEventPublisherState() {
  const { url, key } = getSupabaseConfig();
  if (url && key) {
    try {
      const res = await fetch(
        `${url}/rest/v1/pickleball_settings?key=eq.${STATE_KEY}&select=value&limit=1`,
        {
          headers: {
            apikey: key,
            Authorization: `Bearer ${key}`,
          },
          cache: 'no-store',
        }
      );
      if (res.ok) {
        const rows = await res.json();
        if (rows && rows.length > 0 && rows[0].value) {
          const parsed = typeof rows[0].value === 'string'
            ? JSON.parse(rows[0].value)
            : rows[0].value;
          const defaults = getDefaultState();
          const rawTemplates = Array.isArray(parsed.templates) && parsed.templates.length > 0
            ? parsed.templates
            : defaults.templates;
          return {
            settings: { ...defaults.settings, ...(parsed.settings || {}) },
            templates: normalizeLoadedTemplates(rawTemplates),
            savedEvents: Array.isArray(parsed.savedEvents) ? parsed.savedEvents : [],
          };
        }
      }
    } catch (err) {
      console.warn('[templeEventsStore] Failed to load from Supabase:', err.message);
    }
  }

  // Fallback to local file
  try {
    const raw = await fs.readFile(LOCAL_FALLBACK_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    const defaults = getDefaultState();
    const rawTemplates = Array.isArray(parsed.templates) && parsed.templates.length > 0
      ? parsed.templates
      : defaults.templates;
    return {
      settings: { ...defaults.settings, ...(parsed.settings || {}) },
      templates: normalizeLoadedTemplates(rawTemplates),
      savedEvents: Array.isArray(parsed.savedEvents) ? parsed.savedEvents : [],
    };
  } catch {
    return getDefaultState();
  }
}

export async function saveEventPublisherState(newState) {
  const stateToSave = {
    settings: newState.settings || getDefaultState().settings,
    templates: Array.isArray(newState.templates) ? newState.templates : DEFAULT_TEMPLATES,
    savedEvents: Array.isArray(newState.savedEvents) ? newState.savedEvents.slice(0, 100) : [],
  };

  const { url, key } = getSupabaseConfig();
  let savedToSupabase = false;

  if (url && key) {
    try {
      const checkRes = await fetch(
        `${url}/rest/v1/pickleball_settings?key=eq.${STATE_KEY}&select=key&limit=1`,
        {
          headers: {
            apikey: key,
            Authorization: `Bearer ${key}`,
          },
          cache: 'no-store',
        }
      );
      const exists = checkRes.ok && (await checkRes.json()).length > 0;
      const serialized = JSON.stringify(stateToSave);

      if (exists) {
        const upRes = await fetch(
          `${url}/rest/v1/pickleball_settings?key=eq.${STATE_KEY}`,
          {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              apikey: key,
              Authorization: `Bearer ${key}`,
              Prefer: 'return=minimal',
            },
            body: JSON.stringify({ value: serialized, updated_at: new Date().toISOString() }),
          }
        );
        savedToSupabase = upRes.ok;
      } else {
        const inRes = await fetch(`${url}/rest/v1/pickleball_settings`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: key,
            Authorization: `Bearer ${key}`,
            Prefer: 'return=minimal',
          },
          body: JSON.stringify({
            key: STATE_KEY,
            value: serialized,
            updated_at: new Date().toISOString(),
          }),
        });
        savedToSupabase = inRes.ok;
      }
    } catch (err) {
      console.warn('[templeEventsStore] Failed to save to Supabase:', err.message);
    }
  }

  // Always write local backup if possible
  try {
    await fs.mkdir(path.dirname(LOCAL_FALLBACK_PATH), { recursive: true });
    await fs.writeFile(LOCAL_FALLBACK_PATH, JSON.stringify(stateToSave, null, 2), 'utf8');
  } catch {
    // Ignore read-only filesystem errors in serverless environments
  }

  return { savedToSupabase, state: stateToSave };
}

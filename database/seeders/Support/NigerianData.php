<?php

namespace Database\Seeders\Support;

/**
 * Demo data pools. All people generated from these lists are fictional.
 */
final class NigerianData
{
    public const ZONES = [
        1 => ['North Central', 'NC'], 2 => ['North East', 'NE'], 3 => ['North West', 'NW'],
        4 => ['South East', 'SE'], 5 => ['South South', 'SS'], 6 => ['South West', 'SW'],
    ];

    public const CAPITALS = [
        'FCT' => 'Abuja', 'Benue' => 'Makurdi', 'Kogi' => 'Lokoja', 'Nasarawa' => 'Lafia', 'Niger' => 'Minna', 'Kwara' => 'Ilorin',
        'Plateau' => 'Jos', 'Adamawa' => 'Yola', 'Bauchi' => 'Bauchi', 'Gombe' => 'Gombe', 'Borno' => 'Maiduguri', 'Taraba' => 'Jalingo',
        'Yobe' => 'Damaturu', 'Jigawa' => 'Dutse', 'Kaduna' => 'Kaduna', 'Kano' => 'Kano', 'Katsina' => 'Katsina', 'Kebbi' => 'Birnin Kebbi',
        'Sokoto' => 'Sokoto', 'Zamfara' => 'Gusau', 'Abia' => 'Umuahia', 'Anambra' => 'Awka', 'Ebonyi' => 'Abakaliki', 'Enugu' => 'Enugu',
        'Imo' => 'Owerri', 'Akwa Ibom' => 'Uyo', 'Bayelsa' => 'Yenagoa', 'Cross River' => 'Calabar', 'Delta' => 'Asaba', 'Edo' => 'Benin City',
        'Rivers' => 'Port Harcourt', 'Ekiti' => 'Ado-Ekiti', 'Lagos' => 'Ikeja', 'Ogun' => 'Abeokuta', 'Ondo' => 'Akure', 'Osun' => 'Osogbo', 'Oyo' => 'Ibadan',
    ];

    /** Name pools keyed by cultural group. */
    public const NAMES = [
        'hausa' => [
            'male' => ['Abubakar', 'Usman', 'Ibrahim', 'Musa', 'Aliyu', 'Sani', 'Bello', 'Yusuf', 'Abdullahi', 'Umar', 'Haruna', 'Mustapha', 'Nasiru', 'Kabiru', 'Shehu', 'Garba', 'Lawal', 'Sadiq', 'Aminu', 'Bashir', 'Idris', 'Mohammed', 'Jamilu', 'Tijjani', 'Zakari', 'Bukar', 'Modu', 'Auwal', 'Salisu', 'Nura'],
            'female' => ['Aisha', 'Fatima', 'Hauwa', 'Zainab', 'Amina', 'Hadiza', 'Maryam', 'Halima', 'Rakiya', 'Safiya', 'Bilkisu', 'Hafsat', 'Khadija', 'Ramatu', 'Sa\'adatu', 'Asma\'u', 'Firdausi', 'Jamila', 'Nafisa', 'Salamatu', 'Fanna', 'Yagana', 'Hassana', 'Husseina', 'Rukayya'],
            'surname' => ['Abdullahi', 'Bello', 'Danjuma', 'Garba', 'Ibrahim', 'Mohammed', 'Musa', 'Sani', 'Suleiman', 'Usman', 'Yakubu', 'Aliyu', 'Umar', 'Lawal', 'Shehu', 'Gambo', 'Tanko', 'Adamu', 'Bala', 'Hassan', 'Idris', 'Jibrin', 'Kabir', 'Mairiga', 'Wada', 'Yahaya', 'Zubairu', 'Kolo', 'Goni', 'Bukar', 'Dikko', 'Kurfi', 'Gwarzo', 'Kazaure', 'Abubakar'],
        ],
        'yoruba' => [
            'male' => ['Adebayo', 'Olumide', 'Oluwaseun', 'Babatunde', 'Olusegun', 'Adewale', 'Kayode', 'Tunde', 'Femi', 'Gbenga', 'Damilola', 'Ayodeji', 'Oluwatobi', 'Akinwale', 'Olaniyi', 'Rotimi', 'Segun', 'Temitope', 'Adewunmi', 'Bamidele', 'Oladele', 'Kolawole', 'Opeyemi', 'Ademola', 'Tolulope'],
            'female' => ['Adeola', 'Folake', 'Funmilayo', 'Titilayo', 'Omolara', 'Yetunde', 'Bukola', 'Abimbola', 'Oluwakemi', 'Temitope', 'Mojisola', 'Bolanle', 'Ronke', 'Adebimpe', 'Foluke', 'Iyabo', 'Kehinde', 'Taiwo', 'Modupe', 'Oluwaseyi', 'Olufunke', 'Omowunmi', 'Adenike', 'Toyin', 'Morenike'],
            'surname' => ['Adeyemi', 'Ogunleye', 'Adebayo', 'Afolabi', 'Oladipo', 'Ogundipe', 'Akinola', 'Balogun', 'Olaniyan', 'Adeleke', 'Oyelaran', 'Ajayi', 'Ogunbiyi', 'Alabi', 'Oyewole', 'Adesanya', 'Bankole', 'Odunsi', 'Olatunji', 'Akintola', 'Ilori', 'Oyebanji', 'Olawale', 'Aina', 'Adekunle', 'Ogunsola', 'Fasanya', 'Oyedepo', 'Ojo', 'Salami', 'Lawal', 'Raji', 'Bakare'],
        ],
        'igbo' => [
            'male' => ['Chukwuemeka', 'Obinna', 'Chinedu', 'Ifeanyi', 'Emeka', 'Nnamdi', 'Chidi', 'Uchenna', 'Kelechi', 'Ikechukwu', 'Chibuike', 'Okechukwu', 'Somtochukwu', 'Tochukwu', 'Ebuka', 'Onyekachi', 'Chinonso', 'Arinze', 'Nonso', 'Kenechukwu', 'Chijioke', 'Ugochukwu', 'Ikenna', 'Azubuike', 'Chukwudi'],
            'female' => ['Ngozi', 'Chioma', 'Adaeze', 'Nkechi', 'Chiamaka', 'Ifeoma', 'Uchechi', 'Obiageli', 'Amarachi', 'Chinwe', 'Ogechi', 'Nneka', 'Oluchi', 'Ebere', 'Chidinma', 'Ijeoma', 'Adaobi', 'Kosisochukwu', 'Chisom', 'Nkiruka', 'Onyinye', 'Ukamaka', 'Chinyere', 'Ugonna', 'Ifunanya'],
            'surname' => ['Okafor', 'Okonkwo', 'Eze', 'Nwosu', 'Obi', 'Okeke', 'Nwankwo', 'Chukwu', 'Onyeka', 'Nwachukwu', 'Okoro', 'Ibe', 'Ugwu', 'Anyanwu', 'Nnaji', 'Ezeh', 'Agu', 'Okoye', 'Udeh', 'Nwafor', 'Onuoha', 'Ekwueme', 'Iwu', 'Mbah', 'Uzoma', 'Ezeani', 'Obiora', 'Nwoye', 'Onwuka', 'Igwe'],
        ],
        'southsouth' => [
            'male' => ['Tamunosiki', 'Ebikabowei', 'Preye', 'Tonye', 'Etim', 'Effiong', 'Bassey', 'Okon', 'Ubong', 'Osagie', 'Osaro', 'Ehis', 'Efosa', 'Oghenekaro', 'Ovie', 'Tega', 'Nsikak', 'Aniekan', 'Ibinabo', 'Douye', 'Ebiye', 'Idongesit', 'Oghenero', 'Ekpenyong', 'Osas'],
            'female' => ['Ebiere', 'Ekaette', 'Imaobong', 'Eno', 'Ofonime', 'Itohan', 'Efe', 'Oghenefejiro', 'Ese', 'Tari', 'Boma', 'Ibiere', 'Idara', 'Mfon', 'Uduak', 'Osaretin', 'Ivie', 'Ejiro', 'Tamara', 'Inemesit', 'Edikan', 'Ewomazino', 'Oyinkansola', 'Ebimobowei', 'Nimi'],
            'surname' => ['Bassey', 'Effiong', 'Etim', 'Okon', 'Udoh', 'Akpan', 'Ekpo', 'Inyang', 'Edet', 'Osagie', 'Omoregie', 'Aigbe', 'Ehigie', 'Ogbe', 'Briggs', 'Dagogo', 'Amadi', 'Wokoma', 'Ogan', 'Ikiriko', 'Tariah', 'Amachree', 'Dappa', 'Oghenekevwe', 'Edewor', 'Omonigho', 'Egbon', 'Ita', 'Asuquo', 'Ukpong'],
        ],
        'middlebelt' => [
            'male' => ['Terver', 'Aondona', 'Msughter', 'Ojonugwa', 'Danladi', 'Gyang', 'Dachung', 'Nanpon', 'Bitrus', 'Yohanna', 'Joshua', 'Daniel', 'Emmanuel', 'Ishaya', 'Mathew', 'Pius', 'Iorwuese', 'Ocheja', 'Ndagi', 'Saidu', 'Sunday', 'Philemon', 'Solomon', 'Jonah', 'Dauda'],
            'female' => ['Ochanya', 'Mnena', 'Doosuur', 'Ladi', 'Rifkatu', 'Lami', 'Kaneng', 'Naomi', 'Esther', 'Ruth', 'Comfort', 'Blessing', 'Grace', 'Mercy', 'Hannah', 'Nguveren', 'Ojoma', 'Ene', 'Hyelni', 'Talatu', 'Asibi', 'Deborah', 'Jummai', 'Nmadu', 'Ngozi'],
            'surname' => ['Iorver', 'Agbo', 'Ochai', 'Odeh', 'Adah', 'Gyang', 'Dung', 'Pam', 'Davou', 'Dakwak', 'Bot', 'Ndagi', 'Kolo', 'Yakubu', 'Shaibu', 'Abu', 'Idakwo', 'Ameh', 'Ocheja', 'Akpa', 'Aondoakaa', 'Terkula', 'Ikyaator', 'Mamman', 'Gbadamosi', 'Jiya', 'Nma', 'Tsado', 'Awuna', 'Okpe'],
        ],
    ];

    /** Cultural group by state (used to give officers names consistent with their state of origin). */
    public static function groupForState(string $state, int $zone): string
    {
        return match (true) {
            in_array($state, ['Kwara', 'Lagos', 'Ogun', 'Oyo', 'Osun', 'Ondo', 'Ekiti'], true) => 'yoruba',
            in_array($state, ['Delta'], true) => mt_rand(0, 2) ? 'southsouth' : 'igbo',
            in_array($state, ['Niger'], true) => mt_rand(0, 1) ? 'hausa' : 'middlebelt',
            $zone === 2 || $zone === 3 => 'hausa',
            $zone === 4 => 'igbo',
            $zone === 5 => 'southsouth',
            default => 'middlebelt',
        };
    }

    public const PHONE_PREFIXES = ['0803', '0806', '0813', '0816', '0703', '0706', '0810', '0814', '0903', '0906', '0805', '0807', '0815', '0705', '0905', '0802', '0808', '0812', '0701', '0708', '0902', '0809', '0817', '0818', '0908', '0909'];

    public const ABUJA_DISTRICTS = ['Garki II', 'Wuse II', 'Maitama', 'Asokoro', 'Gwarinpa', 'Kubwa', 'Lugbe', 'Karu', 'Nyanya', 'Jabi', 'Utako', 'Life Camp', 'Apo', 'Lokogoma', 'Kado', 'Dutse Alhaji', 'Gwagwalada', 'Kuje', 'Durumi', 'Galadimawa', 'Jahi', 'Katampe', 'Wuye', 'Mabushi', 'Area 11, Garki'];

    public const ABUJA_STREETS = ['Aminu Kano Crescent', 'Ademola Adetokunbo Crescent', 'Gana Street', 'Lobito Crescent', 'Ahmadu Bello Way', 'Herbert Macaulay Way', 'Tafawa Balewa Way', 'Ladoke Akintola Boulevard', 'Obafemi Awolowo Way', 'Constitution Avenue', 'Yakubu Gowon Crescent', 'Mike Akhigbe Way', 'Nnamdi Azikiwe Street', 'Sultan Abubakar Way', 'Kashim Ibrahim Way', 'Moshood Abiola Way', 'Umaru Musa Yar\'Adua Way', 'Ebitu Ukiwe Street', 'Adetokunbo Ademola Crescent', '1st Avenue', '3rd Avenue', '69 Road', 'Mobil Road'];

    public const UNIVERSITIES = ['Ahmadu Bello University, Zaria', 'University of Lagos', 'University of Ibadan', 'University of Nigeria, Nsukka', 'Obafemi Awolowo University, Ile-Ife', 'Bayero University, Kano', 'University of Benin', 'University of Port Harcourt', 'University of Ilorin', 'University of Jos', 'University of Abuja', 'University of Maiduguri', 'Usmanu Danfodiyo University, Sokoto', 'Nnamdi Azikiwe University, Awka', 'Federal University of Technology, Minna', 'Federal University of Technology, Akure', 'Federal University of Technology, Owerri', 'University of Calabar', 'University of Uyo', 'Benue State University, Makurdi', 'Lagos State University', 'Nasarawa State University, Keffi'];

    public const POLYTECHNICS = ['Kaduna Polytechnic', 'Yaba College of Technology', 'Federal Polytechnic, Bida', 'Auchi Polytechnic', 'Federal Polytechnic, Nekede', 'The Polytechnic, Ibadan', 'Federal Polytechnic, Mubi', 'Federal College of Education, Zaria', 'Federal Polytechnic, Ilaro', 'Rivers State Polytechnic, Bori'];

    public const BANKS = ['Access Bank', 'Zenith Bank', 'First Bank of Nigeria', 'Guaranty Trust Bank', 'United Bank for Africa', 'Fidelity Bank', 'Union Bank', 'Stanbic IBTC Bank', 'Sterling Bank', 'Ecobank Nigeria', 'First City Monument Bank', 'Wema Bank', 'Polaris Bank', 'Keystone Bank', 'Jaiz Bank'];

    /** Degree studied per cadre code. */
    public const COURSES = [
        'ADM' => ['B.Sc. Public Administration', 'B.Sc. Political Science', 'B.Sc. Sociology', 'B.A. History & International Studies', 'B.Sc. Economics'],
        'EXO' => ['HND Business Administration', 'HND Public Administration', 'B.Sc. Business Administration'],
        'SEC' => ['HND Office Technology & Management', 'OND Secretarial Studies', 'B.Sc. Office & Information Management'],
        'ACC' => ['B.Sc. Accounting', 'B.Sc. Accounting (ICAN)', 'HND Accountancy'],
        'AUD' => ['B.Sc. Accounting', 'B.Sc. Banking & Finance'],
        'ICT' => ['B.Sc. Computer Science', 'B.Eng. Computer Engineering', 'B.Tech. Information Technology'],
        'ENG' => ['B.Eng. Civil Engineering', 'B.Eng. Electrical/Electronic Engineering', 'B.Eng. Mechanical Engineering'],
        'MED' => ['MBBS', 'B.N.Sc. Nursing Science', 'B.Pharm. Pharmacy'],
        'LEG' => ['LL.B, B.L', 'LL.B, B.L, LL.M'],
        'STA' => ['B.Sc. Statistics', 'B.Sc. Mathematics', 'B.Sc. Economics'],
        'PRO' => ['B.Sc. Purchasing & Supply', 'B.Sc. Business Administration'],
        'INF' => ['B.A. Mass Communication', 'B.Sc. Mass Communication', 'B.A. English'],
        'GEN' => ['SSCE', 'First School Leaving Certificate', 'Trade Test Certificate'],
    ];
}

/**
 * What the driver (or the pilot) says along the ride, shown in the ride panel
 * at the top right. One line per segment of each leg, in ride-summary.json order.
 */

export type Speaker = "patna" | "pilot" | "pune";

export const SPEAKERS: Record<Speaker, { name: string; role: string }> = {
  patna: { name: "Raju bhaiya", role: "Auto driver · Patna" },
  pilot: { name: "Your captain", role: "Flight PAT → PNQ" },
  pune: { name: "Shinde kaka", role: "Auto driver · Pune" },
};

/** text: what they say; en: a quiet English line under it, for Hindi or Marathi. */
export type Line = { by: Speaker; text: string; en?: string };

export const GREETING: Line = {
  by: "patna",
  text: "Litti chokha pakka milega, promise! We start at Bihar Museum. Scroll, and we're off.",
  en: "Litti chokha guaranteed, promise!",
};

export const TALK: Line[][] = [
  [
    {
      by: "patna",
      text: "Bhaiya, Gandhi Maidan chal rahe hain… par pehle thoda litti chokha? Aage ek thela hai, ekdum garam milta hai!",
      en: "On the way to Gandhi Maidan, but first some litti chokha? There's a stall up ahead.",
    },
    {
      by: "patna",
      text: "Lijiye bhaiya, garam garam litti, ghee mein dubo ke, saath mein chokha. Aaram se khaaiye, koi jaldi nahi.",
      en: "Hot litti dipped in ghee, with chokha. Take your time.",
    },
    { by: "patna", text: "Pet bhar gaya? Chaliye, ab seedha Gandhi Maidan!", en: "Full? Straight on to Gandhi Maidan, then." },
  ],
  [
    { by: "patna", text: "Pune? Then the airport first. Twenty minutes, no tension." },
    { by: "pilot", text: "Good morning from the flight deck. Patna to Pune, 1,389 km. Sit back and relax." },
    { by: "pune", text: "Welcome to Pune! Baner, Progreva's office? Bas, half an hour." },
  ],
  [{ by: "pune", text: "Balewadi High Street, just round the corner. Coffee stop?" }],
  [{ by: "pune", text: "Hinjewadi IT Park. Bit of traffic, but we'll manage." }],
  [
    {
      by: "pune",
      text: "Bhau, Science Park jaana hai na? Vada pav khaana hai kya? Aage ekdum famous wala hai!",
      en: "Off to the Science Park? Fancy a vada pav? There's a famous one just ahead.",
    },
    {
      by: "pune",
      text: "Ghya! Garam vada pav, lal chutney aur tali hui hari mirchi ke saath. Cutting chai bhi?",
      en: "Here you go: hot vada pav with red chutney and fried green chilli. A cutting chai too?",
    },
    { by: "pune", text: "Chala, ab Science Park. Bas pandrah minute!", en: "Right, on to the Science Park. Fifteen minutes." },
  ],
  [{ by: "pune", text: "Morya Gosavi temple, Chinchwad. Old stone, beautiful work." }],
  [
    { by: "pune", text: "Akurdi chalein? D. Y. Patil, aapka college. Bas das minute!", en: "Akurdi? D. Y. Patil, your college. Ten minutes." },
    {
      by: "pune",
      text: "Ye raha aapka college, bhau! MCA ke din yaad aaye? Canteen ki chai, exam ki raatein…",
      en: "Here's your college! Remember the MCA days? Canteen chai, exam nights…",
    },
    { by: "pune", text: "Chalo, andar chalte hain.", en: "Come on, let's go in." },
  ],
  [{ by: "pune", text: "Bhakti Shakti chowk, Nigdi. Nearly there." }],
  [{ by: "pune", text: "Last ride: up to Durga Tekdi, for the city lights." }],
];

/**
 * Chat above the auto on the map, WhatsApp style, as it pulls in at a stall
 * (or the college gate): you ask the driver to stop, he replies, you order.
 */
export type ChatMsg = { from: "you" | "driver"; text: string };
export const CHAT: Record<string, ChatMsg[]> = {
  litti: [
    { from: "you", text: "Bhaiya ruko! 🛑" },
    { from: "driver", text: "Haan ji! Litti chokha? 😋" },
    { from: "you", text: "Do litti, chokha extra, aur teekhi mirchi! 🌶️" },
  ],
  vadapav: [
    { from: "you", text: "Bhau ruko! 🛑" },
    { from: "driver", text: "Vada pav? Ekdum garam! 😋" },
    { from: "you", text: "Ek vada pav, teekhi mirchi do extra! 🌶️🌶️" },
  ],
  college: [
    { from: "you", text: "Bhau, yahi ruko! 🛑" },
    { from: "driver", text: "D. Y. Patil aa gaya! 🎓" },
    { from: "you", text: "MCA wale din yaad aa gaye… 🥹" },
  ],
};

/** Said while parked at a stop (reading its chapter). */
export const arrived = (name: string) => `Here we are: ${name}. Take your time, scroll when you're ready.`;
export const FAREWELL = "That's the ride. Thank you, come again!";

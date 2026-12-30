/** Credits retained with the original Commons file URLs. Add an entry before publishing a licensed photo. */
export const PHOTO_CREDITS: Record<string,{author:string;title:string;source:string;license:string;licenseUrl?:string}> = {
  "https://upload.wikimedia.org/wikipedia/commons/9/94/D%C3%B3lmen_da_Orca.jpg": {
    author:"Alberto", title:"Dólmen da Orca", source:"https://commons.wikimedia.org/wiki/File:D%C3%B3lmen_da_Orca.jpg", license:"CC BY-SA 3.0", licenseUrl:"https://creativecommons.org/licenses/by-sa/3.0/",
  },
  "https://upload.wikimedia.org/wikipedia/commons/1/1c/Farol_de_Le%C3%A7a.jpg": {
    author:"JotaCartas", title:"Farol de Leça", source:"https://commons.wikimedia.org/wiki/File:Farol_de_Le%C3%A7a.jpg", license:"Domínio público",
  },
  "https://upload.wikimedia.org/wikipedia/commons/a/ac/Paderne_Castle.JPG": {
    author:"Beechgrove / Hohum", title:"Paderne Castle", source:"https://commons.wikimedia.org/wiki/File:Paderne_Castle.JPG", license:"Domínio público",
  },
};
export const photoCredit = (src:string) => PHOTO_CREDITS[src];

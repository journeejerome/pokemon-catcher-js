/** * CONFIGURATION DU CANVAS 
 */
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
canvas.width = window.innerWidth;
canvas.height = window.innerHeight;

/** * VARIABLES D'ÉTAT DU JEU 
 */
let gameState = "start"; // start, playing, paused, gameover
let timeLeft = 100;
let score = 0;
let currentPage = 0;
const itemsPerPage = 48;
let timerInterval = null;

/** * DONNÉES ET PERSISTANCE 
 */
let pokedex = {};
let floatingTexts = [];
let highScore = localStorage.getItem("pokemonHighScore") || 0;
let gamesPlayed = parseInt(localStorage.getItem("pokemonGamesPlayed")) || 0;

/** * CONSTANTES GRAPHIQUES 
 */
const sidebarWidth = 300;
const bg = new Image();
bg.src = "./img/background.jpg";

let flashOpacity = 0;
let flashColor = "white";

let hasCountedGame = false;

/** * GESTION DE LA POKÉBALL 
 */
const pokeball = {
  sprite: {
    pokeball: "./img/ball/pokeball.png",
    superball: "./img/ball/greatball.png",
    hyperball: "./img/ball/ultraball.png",
    masterball: "./img/ball/masterball.png",
    memoireball: "./img/ball/cherishball.png",
    rapideball: "./img/ball/quickball.png",
    soinball: "./img/ball/healball.png",
    sombreball: "./img/ball/duskball.png",
    honorball: "./img/ball/premierball.png",
    luxeball: "./img/ball/luxuryball.png",
    chronoball: "./img/ball/timerball.png",
    bisball: "./img/ball/repeatball.png",
    scubaball: "./img/ball/diveball.png",
    filetball: "./img/ball/netball.png",
    faibloball: "./img/ball/nestball.png",
    safariball: "./img/ball/safariball.png",
  },
  x: 100,
  y: 100,
  size: 48,
  speed: 5
};

const ballProgression = [
  { threshold: 0, key: "pokeball" },      // Départ
  { threshold: 5, key: "superball" },     // +5
  { threshold: 12, key: "honorball" },    // +7
  { threshold: 22, key: "soinball" },     // +10
  { threshold: 35, key: "faibloball" },   // +13
  { threshold: 55, key: "bisball" },      // +20
  { threshold: 80, key: "filetball" },    // +25
  { threshold: 110, key: "scubaball" },   // +30
  { threshold: 150, key: "safariball" },  // +40
  { threshold: 200, key: "sombreball" },  // +50
  { threshold: 260, key: "chronoball" },  // +60
  { threshold: 330, key: "rapideball" },  // +70
  { threshold: 420, key: "luxeball" },    // +90
  { threshold: 550, key: "hyperball" },   // +130
  { threshold: 750, key: "masterball" },  // +200
  { threshold: 1000, key: "memoireball" } // Le Graal
];

const ballImages = {};
let currentBallImg = new Image();
const pokemonsOnMap = [];

let unlockMessage = {
  active: false,
  ballName: "",
  img: null,
  timer: 0
};

let confettis = [];

let screenShakeTimer = 0;
const shakeIntensity = 7; // Force du tremblement en pixels

let mouseX = 0;
let mouseY = 0;
let hoveredBall = null; // Stockera la ball survolée

function createConfettis() {
  const colors = ["#FFCC00", "#FF0000", "#00FF00", "#0000FF", "#FFFFFF", "#FF00FF"];
  for (let i = 0; i < 100; i++) {
    confettis.push({
      x: (canvas.width - sidebarWidth) / 2,
      y: canvas.height / 2,
      vx: (Math.random() - 0.5) * 15, // Vitesse horizontale aléatoire
      vy: (Math.random() - 0.5) * 15 - 5, // Vitesse verticale (vers le haut)
      size: Math.random() * 8 + 4,
      color: colors[Math.floor(Math.random() * colors.length)],
      gravity: 0.2,
      friction: 0.98,
      opacity: 1
    });
  }
}

function updateAndDrawConfettis() {
  for (let i = confettis.length - 1; i >= 0; i--) {
    const c = confettis[i];
    
    // Physique
    c.vx *= c.friction;
    c.vy *= c.friction;
    c.vy += c.gravity;
    c.x += c.vx;
    c.y += c.vy;
    c.opacity -= 0.01;

    // Dessin
    ctx.save();
    ctx.globalAlpha = c.opacity;
    ctx.fillStyle = c.color;
    ctx.translate(c.x, c.y);
    ctx.rotate(Math.random() * Math.PI); // Rotation pour l'effet "papier"
    ctx.fillRect(-c.size/2, -c.size/2, c.size, c.size);
    ctx.restore();

    if (c.opacity <= 0) confettis.splice(i, 1);
  }
}

/** * CHARGEMENT DES RESSOURCES 
 */
const imagePromises = [new Promise(r => bg.onload = r)];

for (let key in pokeball.sprite) {
  const img = new Image();
  img.src = pokeball.sprite[key];
  ballImages[key] = img;
  imagePromises.push(new Promise(r => img.onload = r));
}

/** * LOGIQUE POKÉMON (API) 
 */
async function getRandomPokemon() {
  try {
    const response = await fetch("https://tyradex.vercel.app/api/v1/pokemon");
    const pokemons = await response.json();
    
    let selected;
    let attempts = 0;

    // On essaie de trouver un Pokémon qui passe le "test de rareté"
    // Plus un Pokémon est rare (points élevés), plus il a de chances d'être rejeté par le sort
    while (!selected && attempts < 50) {
      const candidate = pokemons[Math.floor(Math.random() * pokemons.length)];
      const catchRate = candidate.catch_rate ?? 255;
      const points = Math.max(1, 255 - catchRate);

      // Probabilité de garder ce Pokémon :
      // Si points = 1 (commun), probabilité = ~99%
      // Si points = 252 (légendaire), probabilité = ~10%
      const spawnChance = Math.max(0.1, (255 - points) / 255);
      
      if (Math.random() < spawnChance) {
        selected = candidate;
      }
      attempts++;
    }

    const p = selected || pokemons[0]; // Sécurité
    const catchRate = p.catch_rate ?? 255;
    const finalPoints = Math.max(1, 255 - catchRate);

    return {
      nom: p.name.fr,
      spriteSrc: p.sprites.regular,
      points: finalPoints,
      size: Math.max(60, 160 - (finalPoints / 2)), 
      img: null
    };
  } catch (e) { console.error(e); }
}

async function spawnPokemon() {
  const pokemon = await getRandomPokemon();
  if (!pokemon) return;

  pokemon.x = Math.random() * (canvas.width - sidebarWidth - pokemon.size);
  pokemon.y = Math.random() * (canvas.height - pokemon.size);

  const img = new Image();
  img.src = pokemon.spriteSrc;
  img.onload = () => {
    pokemon.img = img;
    pokemonsOnMap.push(pokemon);
  };
}

/** * LOGIQUE DE JEU 
 */
function updateCurrentBallSprite() {
  const reachedLevel = [...ballProgression].reverse().find(p => gamesPlayed >= p.threshold);
  if (reachedLevel && ballImages[reachedLevel.key]) {
    currentBallImg = ballImages[reachedLevel.key];
  }
}

const keys = {
  arrowup: false, arrowdown: false, arrowleft: false, arrowright: false,
  z: false, q: false, s: false, d: false
};

function updatePokeball() {
  if (keys.arrowup || keys.z) pokeball.y -= pokeball.speed;
  if (keys.arrowdown || keys.s) pokeball.y += pokeball.speed;
  if (keys.arrowleft || keys.q) pokeball.x -= pokeball.speed;
  if (keys.arrowright || keys.d) pokeball.x += pokeball.speed;

  pokeball.x = Math.max(0, Math.min(canvas.width - sidebarWidth - pokeball.size, pokeball.x));
  pokeball.y = Math.max(0, Math.min(canvas.height - pokeball.size, pokeball.y));
}

function checkCollision() {
  for (let i = pokemonsOnMap.length - 1; i >= 0; i--) {
    const p = pokemonsOnMap[i];
    if (pokeball.x < p.x + p.size && pokeball.x + pokeball.size > p.x &&
        pokeball.y < p.y + p.size && pokeball.y + pokeball.size > p.y) {
      
        if (!hasCountedGame) {
        gamesPlayed++;
        localStorage.setItem("pokemonGamesPlayed", gamesPlayed);
        hasCountedGame = true; // On ne comptera plus cette partie
        const newUnlock = ballProgression.find(p => p.threshold === gamesPlayed);
        if (newUnlock) {
          unlockMessage = {
            active: true,
            ballName: formatBallName(newUnlock.key), // Utilise la fonction de majuscule
            img: ballImages[newUnlock.key],
            timer: 180 // Durée d'affichage (3 secondes à 60fps)
          };
          createConfettis(); // BOOM ! 🎉
          screenShakeTimer = 20;
        }
        updateCurrentBallSprite(); // On vérifie si on débloque un truc direct !
      }
      
      floatingTexts.push({
        x: p.x + p.size / 2, y: p.y, text: `+${p.points}`,
        opacity: 1, color: getRarityColor(p.points)
      });

      flashOpacity = 0.4;
      flashColor = getRarityColor(p.points);
      score += p.points;

      if (pokedex[p.nom]) {
        pokedex[p.nom].count++;
      } else {
        pokedex[p.nom] = { count: 1, points: p.points, img: p.img, nom: p.nom };
      }

      pokeball.speed = Math.min(13, pokeball.speed + 0.5);
      pokemonsOnMap.splice(i, 1);
      spawnPokemon();
    }
  }
}

function drawUnlockNotification() {
  if (!unlockMessage.active) return;

  const centerX = (canvas.width - sidebarWidth) / 2;
  const centerY = canvas.height / 2;

  ctx.save();
  // Effet de fondu à la fin
  if (unlockMessage.timer < 30) ctx.globalAlpha = unlockMessage.timer / 30;

  // Dessin du bandeau
  ctx.fillStyle = "rgba(0, 0, 0, 0.8)";
  ctx.strokeStyle = "#FFCC00";
  ctx.lineWidth = 4;
  ctx.fillRect(centerX - 200, centerY - 100, 400, 150);
  ctx.strokeRect(centerX - 200, centerY - 100, 400, 150);

  // Texte et Image
  ctx.fillStyle = "white";
  ctx.font = "bold 20px Arial";
  ctx.textAlign = "center";
  ctx.fillText("NOUVEL ÉQUIPEMENT DÉBLOQUÉ !", centerX, centerY - 60);
  
  ctx.font = "bold 28px Arial";
  ctx.fillStyle = "#FFCC00";
  ctx.fillText(unlockMessage.ballName, centerX, centerY + 20);

  if (unlockMessage.img) {
    ctx.drawImage(unlockMessage.img, centerX - 30, centerY - 45, 60, 60);
  }

  ctx.restore();

  // Diminution du timer
  unlockMessage.timer--;
  if (unlockMessage.timer <= 0) unlockMessage.active = false;
}

/** * FONCTIONS DE DESSIN (FONCTIONNELLES) 
 */
function getRarityColor(points) {
  // Légendaires/Ultra-rares (ex: catch_rate < 30)
  if (points >= 252) return "#f1c40f"; // Jaune/Or
  // Très rares (ex: catch_rate < 100)
  if (points >= 220) return "#e74c3c"; // Rouge
  // Peu communs
  if (points >= 150) return "#2ecc71";  // Vert
  // Communs
  if (points >= 2) return "#3498db";  // bleu
  return "#ffffff"; // gris
}

function drawButton(text, x, y) {
  ctx.fillStyle = "#FFCC00";
  ctx.strokeStyle = "white";
  ctx.lineWidth = 3;
  ctx.fillRect(x - 100, y - 25, 200, 50);
  ctx.strokeRect(x - 100, y - 25, 200, 50);
  ctx.fillStyle = "black";
  ctx.font = "bold 20px Arial";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y);
}

function drawSidebar() {
  // 1. Fond de la barre
  ctx.fillStyle = "rgba(0, 0, 0, 0.85)";
  ctx.fillRect(canvas.width - sidebarWidth, 0, sidebarWidth, canvas.height);
  
  // 2. Titres et Record
  ctx.fillStyle = "#FFCC00";
  ctx.font = "bold 20px Arial";
  ctx.textAlign = "center";
  ctx.fillText("POKÉDEX", canvas.width - sidebarWidth / 2, 30);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 14px Arial";
  ctx.fillText(`Record: ${highScore}`, canvas.width - sidebarWidth / 2, 55);

  // 3. Tri et Affichage des Pokémon
  const sortedPokedex = Object.values(pokedex).sort((a, b) => (b.count * b.points) - (a.count * a.points));
  let yOffset = 110; 
  const startX = canvas.width - sidebarWidth;

  // Zone limite pour laisser de la place à la collection
  const limitY = canvas.height - 120; 
  let hiddenCount = 0; // Compteur pour les Pokémon non affichés

  sortedPokedex.forEach((p, index) => {
    // Si on dépasse la limite, on ne dessine plus, on compte
    if (yOffset > limitY) {
      hiddenCount++;
      return;
    }

    // Ligne de séparation
    ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(startX + 10, yOffset + 25);
    ctx.lineTo(canvas.width - 10, yOffset + 25);
    ctx.stroke();

    // Sprite, Nom, Quantité et Score
    if (p.img) ctx.drawImage(p.img, startX + 5, yOffset - 24, 48, 48);
    ctx.textAlign = "left";
    ctx.fillStyle = getRarityColor(p.points);
    ctx.font = "bold 14px Arial";
    ctx.fillText(p.nom, startX + 65, yOffset + 12);
    
    ctx.fillStyle = "#AAAAAA";
    ctx.font = "12px Arial";
    ctx.fillText(`x${p.count}`, startX + 180, yOffset + 12);

    ctx.textAlign = "right";
    ctx.fillStyle = "white";
    ctx.font = "bold 13px Arial";
    ctx.fillText((p.count * p.points).toString(), canvas.width - 15, yOffset + 12);
    
    yOffset += 55; 
  });

  // --- 4. SECTION COLLECTION ET INDICATEUR ---
  const trayY = canvas.height - 75;
  const spacing = 28;

  // Fond protecteur pour couper la liste proprement
  ctx.fillStyle = "black";
  ctx.fillRect(startX, trayY - 40, sidebarWidth, 120);

  // Affichage de l'indicateur si des Pokémon sont cachés
  if (hiddenCount > 0) {
    ctx.textAlign = "center";
    ctx.fillStyle = "#AAAAAA";
    ctx.font = "italic 12px Arial";
    ctx.fillText(`+ ${hiddenCount} autre(s) espèce(s)...`, startX + sidebarWidth / 2, trayY - 25);
  }
  
  // Titre Collection
  ctx.textAlign = "left";
  ctx.fillStyle = "#FFCC00";
  ctx.font = "bold 12px Arial";
  ctx.fillText("VOTRE ÉQUIPEMENT", startX + 10, trayY - 10);

  ballProgression.forEach((p, index) => {
    const isUnlocked = gamesPlayed >= p.threshold;
    const img = ballImages[p.key];
    if (img) {
      ctx.save();
      const col = index % 8;
      const row = Math.floor(index / 8);
      if (!isUnlocked) {
        ctx.globalAlpha = 0.2;
        ctx.filter = "grayscale(100%)";
      }
      ctx.drawImage(img, startX + 10 + col * spacing, trayY + row * spacing, 25, 25);
      ctx.restore();
    }
  });
}

function drawControlsVisual() {
  const centerX = canvas.width / 2;
  const startY = canvas.height / 2 + 150;
  const keySize = 40;
  const padding = 5;

  const drawKey = (text, x, y) => {
    ctx.fillStyle = "#FFCC00";
    ctx.strokeStyle = "white";
    ctx.lineWidth = 2;
    ctx.fillRect(x - keySize / 2, y - keySize / 2, keySize, keySize);
    ctx.strokeRect(x - keySize / 2, y - keySize / 2, keySize, keySize);
    ctx.fillStyle = "black";
    ctx.font = "bold 18px Arial";
    ctx.fillText(text, x, y);
  };

  ctx.fillStyle = "white";
  ctx.font = "bold 20px Arial";
  ctx.fillText("Contrôles:", centerX, startY - 80);
  ctx.fillText("Ou", centerX, startY - 10);

  // ZQSD
  drawKey("Z", centerX - 110, startY - 20);
  drawKey("Q", centerX - 110 - keySize - padding, startY + 20);
  drawKey("S", centerX - 110, startY + 20);
  drawKey("D", centerX - 110 + keySize + padding, startY + 20);

  ctx.fillStyle = "white";
  ctx.font = "16px Arial";
  ctx.fillText("Se déplacer", centerX - 110, startY + 60); 

  // Flèches
  drawKey("▲", centerX + 110, startY - 20);
  drawKey("◀", centerX + 110 - keySize - padding, startY + 20);
  drawKey("▼", centerX + 110, startY + 20);
  drawKey("▶", centerX + 110 + keySize + padding, startY + 20);
  ctx.fillStyle = "white";
  ctx.font = "16px Arial";
  ctx.fillText("Se déplacer", centerX + 110, startY + 60); 

  drawKey("Esc", centerX, startY + 90);
  ctx.fillStyle = "white";
  ctx.font = "16px Arial";
  ctx.fillText("Pause", centerX, startY + 130);
}

function drawNextBallProgress() {
    const nextLevel = ballProgression.find(p => gamesPlayed < p.threshold);
    if (!nextLevel) return; // Tout est débloqué

    const prevLevel = [...ballProgression].reverse().find(p => gamesPlayed >= p.threshold);
    const progress = (gamesPlayed - prevLevel.threshold) / (nextLevel.threshold - prevLevel.threshold);
    
    // Dessin d'une petite barre de progression en bas du menu
    const barWidth = 200;
    const x = canvas.width / 2 - barWidth / 2;
    const y = canvas.height / 2 - 60;

    ctx.fillStyle = "#444";
    ctx.fillRect(x, y, barWidth, 10);
    ctx.fillStyle = "#FFCC00";
    ctx.fillRect(x, y, barWidth * progress, 10);
    
    ctx.font = "12px Arial";
    ctx.fillStyle = "white";
    ctx.fillText(`Prochaine ball dans ${nextLevel.threshold - gamesPlayed} parties`, canvas.width / 2, y + 25);
}

function formatBallName(text) {
    // 1. Met la première lettre en majuscule
    // 2. Ajoute un espace avant "ball" et met la majuscule à "Ball"
    let formatted = text.charAt(0).toUpperCase() + text.slice(1);
    return formatted.replace("ball", " Ball");
}

function drawTooltip(ball) {
  const isUnlocked = gamesPlayed >= ball.threshold;
  const name = formatBallName(ball.key);
  const goal = `Objectif : ${ball.threshold} parties`;
  
  ctx.save();
  ctx.font = "bold 14px Arial";
  const nameWidth = ctx.measureText(name).width;
  const goalWidth = ctx.measureText(goal).width;
  const boxWidth = Math.max(nameWidth, goalWidth) + 20;
  
  const tx = mouseX;
  const ty = mouseY - 60;

  // Fond de la bulle
  ctx.fillStyle = "rgba(0, 0, 0, 0.9)";
  ctx.strokeStyle = "#FFCC00";
  ctx.lineWidth = 1;
  ctx.fillRect(tx - boxWidth/2, ty, boxWidth, 45);
  ctx.strokeRect(tx - boxWidth/2, ty, boxWidth, 45);

  // Texte
  ctx.textAlign = "center";
  ctx.fillStyle = isUnlocked ? "#FFCC00" : "#888";
  ctx.fillText(name, tx, ty + 18);
  ctx.fillStyle = "white";
  ctx.font = "12px Arial";
  ctx.fillText(isUnlocked ? "Débloqué !" : goal, tx, ty + 36);
  ctx.restore();
}
/** * ÉCRANS ET INTERFACE 
 */
function drawMenu(title, subtitle) {
  ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = "center";
  ctx.fillStyle = "#FFCC00";
  ctx.font = "bold 60px Arial";
  ctx.fillText(title, canvas.width / 2, canvas.height / 2 - 180);
  
  if (title === "POKÉMON CATCHER") {
    ctx.font = "24px Arial";
    ctx.fillStyle = "white";
    ctx.fillText(`Record à battre : ${highScore}`, canvas.width / 2, canvas.height / 2 - 120);
    const currentLevel = [...ballProgression].reverse().find(p => gamesPlayed >= p.threshold);
    const name = formatBallName(currentLevel.key);
    ctx.drawImage(currentBallImg, canvas.width/2 + 130, canvas.height/2 - 115, 30, 30);
    ctx.fillText(`Équipement : ${name}`, canvas.width / 2, canvas.height / 2 - 90);

    // --- SECTION COLLECTION EN 2 COLONNES (8 par ligne) ---
    const ballSize = 35;
    const spacingX = 45; // Espace horizontal
    const spacingY = 45; // Espace vertical
    const ballsPerLine = 2;
    
    // Calcul pour centrer le bloc de 2x8
    const totalWidth = (ballsPerLine - 1) * spacingX;
    const startX = canvas.width - totalWidth - 70;
    const collectionY = canvas.height / 2 -140;

    ctx.font = "bold 24px Arial";
    ctx.fillStyle = "#FFCC00";
    ctx.textAlign = "right";
    ctx.fillText("COLLECTION", canvas.width - 15 , collectionY - 20);
    ctx.textAlign = "center";

    hoveredBall = null; // Réinitialisation à chaque frame

    ballProgression.forEach((p, index) => {
      const isUnlocked = gamesPlayed >= p.threshold;
      const img = ballImages[p.key];
      
      const col = index % ballsPerLine;
      const row = Math.floor(index / ballsPerLine);
      const posX = startX + (col * spacingX);
      const posY = collectionY + (row * spacingY);

      // --- DÉTECTION DU SURVOL ---
      if (mouseX > posX - ballSize/2 && mouseX < posX + ballSize/2 &&
          mouseY > posY && mouseY < posY + ballSize) {
        hoveredBall = p;
      }

      if (img) {
        ctx.save();
        if (!isUnlocked) {
          ctx.globalAlpha = 0.15;
          ctx.filter = "grayscale(100%)";
        } else if (currentLevel.key === p.key) {
          ctx.shadowBlur = 15;
          ctx.shadowColor = "#FFCC00";
        }
        
        // Si survolée, on agrandit un peu l'icône
        const scale = (hoveredBall === p) ? 1.2 : 1;
        ctx.drawImage(img, posX - (ballSize*scale)/2, posY - (ballSize*(scale-1))/2, ballSize * scale, ballSize * scale);
        ctx.restore();
      }
    });

    // --- DESSIN DE L'INFOBULLE ---
    if (hoveredBall) {
      drawTooltip(hoveredBall);
    }

    drawNextBallProgress();
    drawControlsVisual();
  }

  if (title === "PAUSE") {
    ctx.fillStyle = "white";
    ctx.fillText(subtitle, canvas.width / 2, canvas.height / 2);
  } else {
    drawButton(subtitle, canvas.width / 2, canvas.height / 3 * 1.55);
  }
}

function drawEndScreen() {
  ctx.fillStyle = "rgba(0, 0, 0, 0.85)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = "center";
  ctx.fillStyle = "#FFCC00";
  ctx.font = "bold 40px Arial";
  ctx.fillText("POKÉDEX FINAL", canvas.width / 2, 60);

  ctx.font = "bold 20px Arial";
  ctx.fillStyle = "white";
  ctx.fillText(`Score : ${score}`, canvas.width / 2, 100);
  
  if (score >= highScore && score > 0) {
    ctx.fillStyle = "#f4f747ff";
    ctx.fillText(`NOUVEAU RECORD : ${score} !`, canvas.width / 2, 130);
  } else {
    ctx.fillText(`Meilleur Score : ${highScore}`, canvas.width / 2, 130);
  }

  const fullList = Object.values(pokedex).sort((a, b) => b.points - a.points);
  const pageItems = fullList.slice(currentPage * itemsPerPage, (currentPage + 1) * itemsPerPage);

  const cols = 12;
  const colWidth = 150;
  const rowHeight = 140;
  const startX = (canvas.width - (cols * colWidth)) / 2 + colWidth / 2;
  const startY = 220;

  pageItems.forEach((p, index) => {
    const x = startX + (index % cols * colWidth);
    const y = startY + (Math.floor(index / cols) * rowHeight);
    if (p.img) ctx.drawImage(p.img, x - 40, y - 70, 80, 80);
    ctx.fillStyle = getRarityColor(p.points);
    ctx.fillText(p.nom, x, y + 25);
    ctx.fillStyle = "white";
    ctx.font = "12px Arial";
    ctx.fillText(`x${p.count}`, x, y + 45);
  });

  // Navigation
  const btnY = canvas.height - 60;
  ctx.fillStyle = "white";
  ctx.font = "bold 30px Arial";
  ctx.fillText("<", canvas.width / 2 - 70, btnY);
  ctx.fillText(">", canvas.width / 2 + 70, btnY);
  ctx.font = "18px Arial";
  ctx.fillText(`Page ${currentPage + 1} / ${Math.ceil(fullList.length / itemsPerPage) || 1}`, canvas.width / 2, btnY);
}

/** * SYSTÈME DE BOUCLE ET INPUTS 
 */
function startTimer() {
  if (timerInterval) clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    if (timeLeft > 0) timeLeft--;
    else {
      gameState = "gameover";
      clearInterval(timerInterval);
      if (score > highScore) {
        highScore = score;
        localStorage.setItem("pokemonHighScore", highScore);
      }
    }
  }, 1000);
}

function resetGame() {
  score = 0;
  timeLeft = 100;
  pokedex = {};
  floatingTexts = [];
  confettis = [];
  pokeball.speed = 5;
  pokeball.x = canvas.width / 2;
  pokeball.y = canvas.height / 2;
  currentPage = 0;
  hasCountedGame = false;
  updateCurrentBallSprite();
  gameState = "playing";
  startTimer();
}

function render() {
  ctx.save(); // 1. On sauvegarde l'état initial (centré)

  // --- LOGIQUE DE TREMBLEMENT ---
  if (screenShakeTimer > 0) {
    const shakeX = (Math.random() - 0.5) * shakeIntensity;
    const shakeY = (Math.random() - 0.5) * shakeIntensity;
    ctx.translate(shakeX, shakeY); // On décale tout le canvas
    screenShakeTimer--;
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bg, 0, 0, canvas.width, canvas.height);

  if (gameState === "start") {
    drawMenu("POKÉMON CATCHER", "COMMENCER");
  } 
  else if (gameState === "playing" || gameState === "paused") {
    pokemonsOnMap.forEach(p => p.img && ctx.drawImage(p.img, p.x, p.y, p.size, p.size));
    
    if (gameState === "playing") {
      updatePokeball();
      checkCollision();
      drawUnlockNotification();
      updateAndDrawConfettis();
    }

    if (flashOpacity > 0) {
      ctx.save();
      ctx.globalAlpha = flashOpacity;
      ctx.fillStyle = flashColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.restore();
      flashOpacity -= 0.02;
    }

    ctx.drawImage(currentBallImg, pokeball.x, pokeball.y, pokeball.size, pokeball.size);
    
    // Floating texts
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ctx.save();
      ctx.globalAlpha = ft.opacity;
      ctx.fillStyle = ft.color;
      ctx.font = "bold 24px Arial";
      ctx.fillText(ft.text, ft.x, ft.y);
      ft.y -= 1.5; ft.opacity -= 0.02;
      if (ft.opacity <= 0) floatingTexts.splice(i, 1);
      ctx.restore();
    }

    // UI
    ctx.textAlign = "left"; ctx.fillStyle = "white"; ctx.font = "bold 24px Arial";
    ctx.fillText(`Score: ${score}`, 20, 40);
    ctx.textAlign = "right";
    ctx.fillText(`Temps: ${timeLeft}s`, canvas.width - sidebarWidth - 20, 40);
    
    drawSidebar();
    if (gameState === "paused") drawMenu("PAUSE", "REPRENDRE (ECHAP)");
  } 
  else if (gameState === "gameover") {
    drawEndScreen();
    drawButton("RELANCER", canvas.width / 2, canvas.height - 125);
  }

  ctx.restore(); // 2. On remet le canvas à sa position d'origine pour la prochaine frame

  requestAnimationFrame(render);
}

// Event Listeners
window.addEventListener("keydown", e => {
  const k = e.key.toLowerCase();
  if (k in keys) { e.preventDefault(); keys[k] = true; }
  if (e.key === "Escape") {
    if (gameState === "playing") { gameState = "paused"; clearInterval(timerInterval); }
    else if (gameState === "paused") { gameState = "playing"; startTimer(); }
  }
});

window.addEventListener("keyup", e => {
  const k = e.key.toLowerCase();
  if (k in keys) keys[k] = false;
});

window.addEventListener("mousedown", e => {
  const mouseX = e.clientX, mouseY = e.clientY;
  const centerX = canvas.width / 2;

  if (gameState === "start") {
    const btnY = canvas.height / 3 * 1.4;
    if (mouseX > centerX - 100 && mouseX < centerX + 100 && mouseY > btnY + 20 && mouseY < btnY + 72) resetGame();
  }
  else if (gameState === "gameover") {
    if (mouseX > centerX - 100 && mouseX < centerX + 100 && mouseY > canvas.height - 150 && mouseY < canvas.height - 100) resetGame();
    
    const arrowY = canvas.height - 60;
    if (mouseY > arrowY - 30 && mouseY < arrowY + 30) {
      if (mouseX > centerX - 100 && mouseX < centerX - 40 && currentPage > 0) currentPage--;
      if (mouseX > centerX + 40 && mouseX < centerX + 100 && (currentPage + 1) * itemsPerPage < Object.keys(pokedex).length) currentPage++;
    }
  }
});

window.addEventListener("mousemove", (e) => {
  mouseX = e.clientX;
  mouseY = e.clientY;
});
/** * INITIALISATION FINALE 
 */
Promise.all(imagePromises).then(() => {
  updateCurrentBallSprite();
  for(let i=0; i<3; i++) spawnPokemon();
  render();
});
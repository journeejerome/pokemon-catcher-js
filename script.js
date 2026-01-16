const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

canvas.width = window.innerWidth;
canvas.height = window.innerHeight;

const bg = new Image();
bg.src = "./img/background.jpg";

const pokeballImg = new Image();
pokeballImg.src = "./img/pokeball.png";

const pokemonsOnMap = [];


let gameState = "start"; // États possibles : "start", "playing", "paused", "gameover"
let timeLeft = 120;
let score = 0;
let currentPage = 0;
const itemsPerPage = 48;
let timerInterval = null;

// On déplace la liste des Pokémon ici pour pouvoir la vider facilement
let pokedex = {};
let floatingTexts = [];
let caughtPokemons = [];

const sidebarWidth = 300;  // Largeur de la barre latérale

let flashOpacity = 0;
let flashColor = "white";

let highScore = localStorage.getItem("pokemonHighScore") || 0;

/* const timerInterval = setInterval(() => {
  if (timeLeft > 0) {
    timeLeft--;
  } else {
    gameActive = false; // Arrête le jeu
    clearInterval(timerInterval); // Arrête le timer
  }
}, 1000); */

async function getRandomPokemon() {
  const response = await fetch("https://tyradex.vercel.app/api/v1/pokemon");
  const pokemons = await response.json();

  const p = pokemons[Math.floor(Math.random() * pokemons.length)];
  const catchRate = p.catch_rate ?? 255;

  const points = Math.max(1, Math.round(100 - (catchRate / 255) * 100));

  return {
    nom: p.name.fr,
    spriteSrc: p.sprites.regular,
    points,
    size: Math.max(64, 164 - points),
    x: 0,
    y: 0,
    img: null
  };
}

async function spawnPokemon() {
  const pokemon = await getRandomPokemon();

  pokemon.x = Math.random() * (canvas.width - sidebarWidth - pokemon.size);
  pokemon.y = Math.random() * (canvas.height - pokemon.size);

  const img = new Image();
  img.src = pokemon.spriteSrc;

  img.onload = () => {
    pokemon.img = img;
    pokemonsOnMap.push(pokemon);
  };
}

const keys = {
  ArrowUp: false,
  ArrowDown: false,
  ArrowLeft: false,
  ArrowRight: false
};

const pokeball = {
  x: 100,
  y: 100,
  size: 48,
  speed: 5
};


function updatePokeball() {
  if (keys.ArrowUp) pokeball.y -= pokeball.speed;
  if (keys.ArrowDown) pokeball.y += pokeball.speed;
  if (keys.ArrowLeft) pokeball.x -= pokeball.speed;
  if (keys.ArrowRight) pokeball.x += pokeball.speed;
  
  pokeball.x = Math.max(0, Math.min(canvas.width - sidebarWidth - pokeball.size, pokeball.x));
  pokeball.y = Math.max(0, Math.min(canvas.height - pokeball.size, pokeball.y));
}

function checkCollision() {
  for (let i = pokemonsOnMap.length - 1; i >= 0; i--) {
    const p = pokemonsOnMap[i];
    
    if (
      pokeball.x < p.x + p.size &&
      pokeball.x + pokeball.size > p.x &&
      pokeball.y < p.y + p.size &&
      pokeball.y + pokeball.size > p.y
    ) {
      // --- NOUVEAU : AJOUT DU TEXTE FLOTTANT ---
      floatingTexts.push({
        x: p.x + p.size / 2,
        y: p.y,
        text: `+${p.points}`,
        opacity: 1,
        color: getRarityColor(p.points)
      });
      
      flashOpacity = 0.4; // Intensité du flash (0 à 1)
      flashColor = getRarityColor(p.points); // Le flash prend la couleur de rareté !
      
      score += p.points;
      
      // GESTION DU POKEDEX
      if (pokedex[p.nom]) {
        pokedex[p.nom].count++; // Déjà capturé : on incrémente
      } else {
        // Premier exemplaire : on stocke ses infos
        pokedex[p.nom] = {
          count: 1,
          points: p.points,
          img: p.img, // On garde la référence vers l'image déjà chargée
          nom: p.nom
        };
      }
      
      pokeball.speed = Math.min(13, pokeball.speed + 0.5);
      pokemonsOnMap.splice(i, 1);
      spawnPokemon();
    }
  }
}

function drawFloatingTexts() {
  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    const ft = floatingTexts[i];
    
    ctx.save(); // Sauvegarde l'état du contexte
    ctx.globalAlpha = ft.opacity;
    ctx.fillStyle = ft.color;
    ctx.font = "bold 24px Arial";
    ctx.textAlign = "center";
    
    // On dessine le texte
    ctx.fillText(ft.text, ft.x, ft.y);
    
    // Animation : il monte et s'efface
    ft.y -= 1.5;
    ft.opacity -= 0.02;
    
    // On le supprime du tableau s'il est invisible
    if (ft.opacity <= 0) {
      floatingTexts.splice(i, 1);
    }
    ctx.restore(); // Restaure l'état (reset l'alpha)
  }
}

function drawSidebar() {
  // Fond de la barre
  ctx.fillStyle = "rgba(0, 0, 0, 0.8)";
  ctx.fillRect(canvas.width - sidebarWidth, 0, sidebarWidth, canvas.height);
  
  // Titre
  ctx.fillStyle = "#FFCC00";
  ctx.font = "bold 20px Arial";
  ctx.textAlign = "center";
  ctx.fillText("POKÉDEX", canvas.width - sidebarWidth / 2, 30);

  // --- AFFICHAGE RECORD ---
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 14px Arial";
  ctx.fillText(`Record: ${highScore}`, canvas.width - sidebarWidth / 2, 55);
  
  // TRI : On transforme l'objet en tableau et on trie par points totaux (count * points)
  const sortedPokedex = Object.values(pokedex).sort((a, b) => {
    return (b.count * b.points) - (a.count * a.points);
  });
  
  let yOffset = 120;
  const spriteSize = 48;
  const startX = canvas.width - sidebarWidth;
  
  sortedPokedex.forEach(p => {
    const rarityColor = getRarityColor(p.points);
    
    // A. Sprite
    if (p.img) {
      ctx.drawImage(p.img, startX + 5, yOffset - 24, spriteSize, spriteSize);
    }
    
    // B. Nom (avec sa couleur de rareté)
    ctx.textAlign = "left";
    ctx.fillStyle = rarityColor;
    ctx.font = "bold 14px Arial";
    ctx.fillText(p.nom, startX + 73, yOffset+12);
    
    // C. Nombre de captures (en gris)
    ctx.fillStyle = "#AAAAAA";
    ctx.font = "12px Arial";
    ctx.fillText(`x${p.count}`, startX + 220, yOffset + 12);
    
    // D. Points totaux
    ctx.textAlign = "right";
    ctx.fillStyle = "white";
    ctx.font = "bold 13px Arial";
    ctx.fillText(`${p.count * p.points}`, canvas.width - 10, yOffset + 12);
    
    // Ligne de séparation très fine (optionnel, pour faire plus propre)
    ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
    ctx.beginPath();
    ctx.moveTo(startX + 10, yOffset + 10);
    ctx.lineTo(canvas.width - 10, yOffset + 10);
    ctx.stroke();
    
    yOffset += 58;
    
    // Arrêt si on dépasse la hauteur
    if (yOffset > canvas.height - 20) return;
  });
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

function drawMenu(title, subtitle) {
  ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  
  ctx.textAlign = "center";
  ctx.fillStyle = "#FFCC00";
  ctx.font = "bold 60px Arial";
  ctx.fillText(title, canvas.width / 2, canvas.height / 2 - 80);
  
  if (title === "POKÉMON CATCHER") {
    ctx.font = "24px Arial";
    ctx.fillStyle = "white";
    ctx.fillText(`Record à battre : ${highScore}`, canvas.width / 2, canvas.height / 2 - 20);
  }
    
  if (title === "PAUSE") {
    ctx.font = "20px Arial";
    ctx.fillStyle = "white";
    ctx.fillText(subtitle, canvas.width / 2, canvas.height / 2);
  } else {
    drawButton(subtitle, canvas.width / 2, canvas.height / 3 * 1.7);
  }
}

function drawUI() {
  ctx.textAlign = "left";
  ctx.fillStyle = "white";
  ctx.font = "bold 24px Arial";
  ctx.fillText(`Score: ${score}`, 20, 40);
  ctx.textAlign = "right";
  ctx.fillText(`Temps: ${timeLeft}s`, canvas.width - sidebarWidth - 20, 40);
}

function render() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bg, 0, 0, canvas.width, canvas.height);

  if (gameState === "start") {
    drawMenu("POKÉMON CATCHER", "COMMENCER");
  } 
  else if (gameState === "playing" || gameState === "paused") {
    // Dessin du jeu
    for (const p of pokemonsOnMap) {
      if (p.img) ctx.drawImage(p.img, p.x, p.y, p.size, p.size);
    }
    if (gameState === "playing") {
      updatePokeball();
      checkCollision();
    }

    if (flashOpacity > 0) {
      ctx.save();
      ctx.globalAlpha = flashOpacity;
      ctx.fillStyle = flashColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.restore();
      
      flashOpacity -= 0.02; // Diminue l'opacité progressivement
    }
    ctx.drawImage(pokeballImg, pokeball.x, pokeball.y, pokeball.size, pokeball.size);
    drawFloatingTexts();
    drawUI();
    drawSidebar();

    if (gameState === "paused") {
      drawMenu("PAUSE", "REPRENDRE (ECHAP)");
    }
  } 
  else if (gameState === "gameover") {
    drawEndScreen();
    drawButton("RELANCER", canvas.width / 2, canvas.height - 125);
    if (score > highScore) {
    highScore = score;
    localStorage.setItem("pokemonHighScore", highScore);
  }
  }

  requestAnimationFrame(render);
}

function drawEndScreen() {
  ctx.fillStyle = "rgba(0, 0, 0, 0.60)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.textAlign = "center";
  ctx.fillStyle = "#FFCC00";
  ctx.font = "bold 40px Arial";
  ctx.fillText("POKÉDEX FINAL", canvas.width / 2, 60);

  // --- MESSAGE RECORD ---
  ctx.font = "bold 20px Arial";
  ctx.fillStyle = "white";
  ctx.fillText(`Score : ${score}`, canvas.width / 2, 100);
  if (score >= highScore && score > 0) {
    ctx.fillStyle = "#f4f747ff"; // Vert si nouveau record
    ctx.fillText(`NOUVEAU RECORD  : ${score} !`, canvas.width / 2, 120);
  } else {
    ctx.fillStyle = "white";
    ctx.fillText(`Meilleur Score : ${highScore}`, canvas.width / 2, 120);
  }

  // TRI PAR RARETÉ (Points de base décroissants)
  const fullList = Object.values(pokedex).sort((a, b) => b.points - a.points);
  
  // Extraction des items de la page actuelle
  const startIndex = currentPage * itemsPerPage;
  const pageItems = fullList.slice(startIndex, startIndex + itemsPerPage);

  // Configuration Grille
  const cols = 12;
  const colWidth = 150;
  const rowHeight = 140;
  const startX = (canvas.width - (cols * colWidth)) / 2 + colWidth / 2;
  const startY = 220;

  pageItems.forEach((p, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const x = startX + (col * colWidth);
    const y = startY + (row * rowHeight);

    // Dessin du Pokémon
    if (p.img) ctx.drawImage(p.img, x - 40, y - 70, 80, 80);
    
    ctx.font = "bold 14px Arial";
    ctx.fillStyle = getRarityColor(p.points);
    ctx.fillText(p.nom, x, y + 25);
    
    ctx.font = "12px Arial";
    ctx.fillStyle = "white";
    ctx.fillText(`Capturés : ${p.count}`, x, y + 45);
  });

  // --- NAVIGATION (BOUTONS) ---
  const btnY = canvas.height - 60;
  ctx.font = "bold 30px Arial";
  
  // Flèche Gauche
  ctx.fillStyle = currentPage > 0 ? "white" : "#444";
  ctx.fillText("<", canvas.width / 2 - 70, btnY);

  // Numéro de page
  ctx.font = "18px Arial";
  ctx.fillStyle = "white";
  const totalPages = Math.ceil(fullList.length / itemsPerPage);
  ctx.fillText(`Page ${currentPage + 1} / ${totalPages || 1}`, canvas.width / 2, btnY - 5);

  // Flèche Droite
  ctx.font = "bold 30px Arial";
  ctx.fillStyle = (currentPage + 1) * itemsPerPage < fullList.length ? "white" : "#444";
  ctx.fillText(">", canvas.width / 2 + 70, btnY);

  ctx.font = "14px Arial";
  ctx.fillStyle = "#888";
  ctx.fillText("Cliquez sur les flèches pour naviguer", canvas.width / 2, canvas.height - 20);
}

function getRarityColor(points) {
  if (points <= 50) return "#3498db"; // Bleu (Commun)
  if (points <= 75) return "#2ecc71"; // Vert (Peu commun)
  if (points <= 95) return "#e74c3c"; // Rouge (Rare)
  return "#f1c40f";                   // Jaune (Légendaire)
}

function startTimer() {
  if (timerInterval) clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    if (timeLeft > 0) {
      timeLeft--;
    } else {
      gameState = "gameover";
      clearInterval(timerInterval);
    }
  }, 1000);
}

function resetGame() {
  score = 0;
  timeLeft = 120;
  pokedex = {};
  floatingTexts = [];
  pokeball.speed = 5;
  pokeball.x = canvas.width / 2;
  pokeball.y = canvas.height / 2;
  currentPage = 0;
  gameState = "playing";
  startTimer();
}

Promise.all([
  new Promise(r => bg.onload = r),
  new Promise(r => pokeballImg.onload = r)
]).then(() => {
  spawnPokemon();
  spawnPokemon();
  spawnPokemon(); // autant que tu veux
  render();
});

window.addEventListener("keydown", e => {
  // Si la touche pressée est une des flèches que l'on gère
  if (e.key in keys) {
    e.preventDefault(); // Bloque le comportement par défaut (le scroll)
    keys[e.key] = true;
  }
});

window.addEventListener("keyup", e => {
  if (e.key in keys) keys[e.key] = false;
});

window.addEventListener("mousedown", e => {
  if (gameState != "gameover") return; // On n'écoute que si le jeu est fini

  const centerX = canvas.width / 2;
  const centerY = canvas.height - 60;

  // Clic sur flèche Gauche (Précédent)
  if (e.clientX > centerX - 100 && e.clientX < centerX - 40 && e.clientY > centerY - 30 && e.clientY < centerY + 30) {
    if (currentPage > 0) currentPage--;
    drawEndScreen(); // On redessine l'écran de fin
  }

  // Clic sur flèche Droite (Suivant)
  const totalSpecies = Object.keys(pokedex).length;
  if (e.clientX > centerX + 40 && e.clientX < centerX + 100 && e.clientY > centerY - 30 && e.clientY < centerY + 30) {
    if ((currentPage + 1) * itemsPerPage < totalSpecies) currentPage++;
    drawEndScreen();
  }
});

// Gestion du clavier pour la Pause
window.addEventListener("keydown", e => {
  if (e.key === "Escape") {
    if (gameState === "playing") {
      gameState = "paused";
      clearInterval(timerInterval);
    } else if (gameState === "paused") {
      gameState = "playing";
      startTimer();
    }
  }
  if (e.key in keys) {
    e.preventDefault();
    keys[e.key] = true;
  }
});

// Gestion des clics sur les boutons
window.addEventListener("mousedown", e => {
  const mouseX = e.clientX;
  const mouseY = e.clientY;
  const centerX = canvas.width / 2;
  const centerY = canvas.height / 3 * 1.7;

  // Bouton COMMENCER (au début)
  if (gameState === "start") {
    if (mouseX > centerX - 100 && mouseX < centerX + 100 && mouseY > centerY - 30 && mouseY < centerY + 30) {
      resetGame();
    }
  }

  // Bouton RELANCER (à la fin)
  if (gameState === "gameover") {
    // Bouton Relancer au centre
    if (mouseX > centerX - 100 && mouseX < centerX + 100 && mouseY > canvas.height - 130 && mouseY < canvas.height - 80) {
      resetGame();
    }
    
    // Navigation flèches (ton code précédent)
    const arrowY = canvas.height - 50;
    if (mouseY > arrowY - 20 && mouseY < arrowY + 20) {
       if (mouseX > centerX - 100 && mouseX < centerX - 40 && currentPage > 0) currentPage--;
       const totalPages = Math.ceil(Object.keys(pokedex).length / itemsPerPage);
       if (mouseX > centerX + 40 && mouseX < centerX + 100 && (currentPage + 1) < totalPages) currentPage++;
    }
  }
});
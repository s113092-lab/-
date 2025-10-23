// --- SCENE SETUP ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x2c3e50);
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.getElementById('container').appendChild(renderer.domElement);

// --- GAME ELEMENTS ---
const tableGeometry = new THREE.BoxGeometry(10, 0.2, 20);
const tableMaterial = new THREE.MeshBasicMaterial({ color: 0x006400 });
const table = new THREE.Mesh(tableGeometry, tableMaterial);
table.position.y = -1;
scene.add(table);

// Table Lines
const lineMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });
const centerLine = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.01, 20), lineMaterial);
centerLine.position.y = -0.89;
scene.add(centerLine);
const borderLeft = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.01, 20), lineMaterial);
borderLeft.position.set(-5, -0.89, 0);
scene.add(borderLeft);
const borderRight = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.01, 20), lineMaterial);
borderRight.position.set(5, -0.89, 0);
scene.add(borderRight);
const borderBack = new THREE.Mesh(new THREE.BoxGeometry(10, 0.01, 0.1), lineMaterial);
borderBack.position.set(0, -0.89, 10);
scene.add(borderBack);
const borderFront = new THREE.Mesh(new THREE.BoxGeometry(10, 0.01, 0.1), lineMaterial);
borderFront.position.set(0, -0.89, -10);
scene.add(borderFront);

// Net
const netGeometry = new THREE.BoxGeometry(10.1, 0.5, 0.1);
const netMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 });
const net = new THREE.Mesh(netGeometry, netMaterial);
net.position.y = -0.75 + 0.25;
scene.add(net);

// --- PADDLE CREATION FUNCTION ---
function createPaddle() {
    const paddleGroup = new THREE.Group();
    const headGeometry = new THREE.CylinderGeometry(1, 1, 0.2, 64);
    const headMaterials = [
        new THREE.MeshBasicMaterial({ color: 0x555555, side: THREE.DoubleSide }),
        new THREE.MeshBasicMaterial({ color: 0xcc0000, side: THREE.DoubleSide }),
        new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide }),
    ];
    const paddleHead = new THREE.Mesh(headGeometry, headMaterials);
    paddleHead.rotation.x = Math.PI / 2;
    paddleGroup.add(paddleHead);

    const handleGeometry = new THREE.CylinderGeometry(0.15, 0.15, 1.2, 32);
    const handleMaterial = new THREE.MeshBasicMaterial({ color: 0x8B4513 });
    const paddleHandle = new THREE.Mesh(handleGeometry, handleMaterial);
    paddleHandle.position.y = -0.7;
    paddleGroup.add(paddleHandle);
    
    paddleGroup.userData.head = paddleHead;
    return paddleGroup;
}

const playerPaddle = createPaddle();
playerPaddle.position.set(0, 0.5, 9);
scene.add(playerPaddle);

const aiPaddle = createPaddle();
aiPaddle.userData.head.material[1].color.set(0x000000);
aiPaddle.userData.head.material[2].color.set(0xcc0000);
aiPaddle.position.set(0, 0.5, -9);
scene.add(aiPaddle);

// Ball
const ballGeometry = new THREE.SphereGeometry(0.15, 32, 32);
const ballMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });
const ball = new THREE.Mesh(ballGeometry, ballMaterial);
ball.userData.velocity = new THREE.Vector3();
scene.add(ball);

// --- GAME STATE ---
let playerScore = 0, aiScore = 0, isGameOver = false;
const WINNING_SCORE = 11;
let ballInPlay = false;
let lastHitBy = null;
let server = 'player'; // Who serves next

const scoreboard = document.getElementById('scoreboard');
const endGameMessage = document.createElement('div');
endGameMessage.style.position = 'absolute';
endGameMessage.style.top = '50%';
endGameMessage.style.left = '50%';
endGameMessage.style.transform = 'translate(-50%, -50%)';
endGameMessage.style.color = 'white';
endGameMessage.style.fontSize = '60px';
endGameMessage.style.textAlign = 'center';
endGameMessage.style.textShadow = '3px 3px 6px #000';
endGameMessage.style.display = 'none';
document.body.appendChild(endGameMessage);

// --- MENU LOGIC ---
let aiDifficulty = 0.13; // Default to medium
let gameStarted = false;
const menu = document.getElementById('menu');

function startGame(difficulty) {
    aiDifficulty = difficulty;
    gameStarted = true;
    menu.style.display = 'none';
    restartGame();
}

document.getElementById('easyBtn').addEventListener('click', () => startGame(0.08));
document.getElementById('mediumBtn').addEventListener('click', () => startGame(0.13));
document.getElementById('hardBtn').addEventListener('click', () => startGame(0.35));

// --- CONTROLS ---
let isMouseDown = false;
window.addEventListener('mousedown', () => { isMouseDown = true; });
window.addEventListener('mouseup', () => { isMouseDown = false; });

const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -9);
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
const intersectPoint = new THREE.Vector3();

window.addEventListener('mousemove', (event) => {
    if (isGameOver) return;
    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(mouse, camera);
    raycaster.ray.intersectPlane(plane, intersectPoint);
    playerPaddle.position.x = THREE.MathUtils.clamp(intersectPoint.x, -8, 8);
    playerPaddle.position.y = THREE.MathUtils.clamp(intersectPoint.y, 0.4, 3);
});

window.addEventListener('click', () => {
    if (isGameOver) {
        restartGame();
    }
});

// --- CAMERA & RESIZE ---
camera.position.set(0, 4, 16);
camera.lookAt(0, 0, 0);

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// --- GAME LOGIC ---
function restartGame() {
    playerScore = 0;
    aiScore = 0;
    isGameOver = false;
    server = 'player';
    endGameMessage.style.display = 'none';
    scoreboard.textContent = `玩家: 0 | 電腦: 0`;
    resetBall();
}

function endGame(playerWon) {
    isGameOver = true;
    ballInPlay = false;
    const message = playerWon ? '你贏了!' : '遊戲結束';
    endGameMessage.innerHTML = `${message}<br><span style="font-size: 30px;">(點擊以重新開始)</span>`;
    endGameMessage.style.display = 'block';
}

function serve() {
    ballInPlay = true;
    lastHitBy = server;
    ball.userData.isServing = true;
    ball.userData.hasBouncedOnServe = false;
    
    // Position the ball higher and closer to the serving paddle
    const serveX = 0;
    const serveY = 2;
    const serveZ = server === 'player' ? 8 : -8;
    ball.position.set(serveX, serveY, serveZ);

    // Give it an initial velocity to bounce on its side of the table first
    const velocityX = 0;
    const velocityY = -0.15; // Increased downward velocity
    const velocityZ = server === 'player' ? -0.25 : 0.25; // Decreased forward velocity
    ball.userData.velocity.set(velocityX, velocityY, velocityZ);
}

function resetBall() {
    ballInPlay = false;
    lastHitBy = null;
    ball.userData.isServing = false;
    ball.userData.hasBouncedOnServe = false; // Reset serve bounce flag
    ball.position.set(0, 2, 0);
    ball.userData.velocity.set(0, 0, 0);
    // Automatically serve after a delay
    setTimeout(serve, 1000);
}

function awardPointTo(player) {
    if (player === 'player') playerScore++;
    else aiScore++;
    
    server = (server === 'player' ? 'ai' : 'player'); // Alternate server

    scoreboard.textContent = `玩家: ${playerScore} | 電腦: ${aiScore}`;

    if (playerScore >= WINNING_SCORE) endGame(true);
    else if (aiScore >= WINNING_SCORE) endGame(false);
    else resetBall();
}

function animate() {
    requestAnimationFrame(animate);
    if (!ballInPlay || !gameStarted) {
        renderer.render(scene, camera);
        return;
    }

    // --- Physics ---
    ball.position.add(ball.userData.velocity);
    ball.userData.velocity.y -= 0.008; // Increased Gravity

    // --- AI ---
    // Make AI reaction faster based on ball speed to handle smashes
    const ballSpeedZ = Math.abs(ball.userData.velocity.z);
    // The base difficulty is for a 'normal' speed, let's say 0.3.
    // We can create a multiplier that scales up from 1 as the speed increases.
    const speedMultiplier = 1 + (ballSpeedZ - 0.3) * 2; // Heuristic value, might need tuning
    const dynamicDifficulty = aiDifficulty * Math.max(1, speedMultiplier); // Don't make AI slower for slow balls

    aiPaddle.position.x += (ball.position.x - aiPaddle.position.x) * dynamicDifficulty;
    aiPaddle.position.x = THREE.MathUtils.clamp(aiPaddle.position.x, -8, 8);
    aiPaddle.position.y += (ball.position.y - aiPaddle.position.y) * dynamicDifficulty;
    aiPaddle.position.y = THREE.MathUtils.clamp(aiPaddle.position.y, 0.4, 3);

    // --- Collisions ---
    const ballBB = new THREE.Box3().setFromObject(ball);

    // Ball goes out of bounds (below floor or too far)
    if (ball.position.y < -5 || Math.abs(ball.position.z) > 20) {
        awardPointTo(lastHitBy === 'player' ? 'ai' : 'player');
        return;
    }

    // Ball hits net
    const netBB = new THREE.Box3().setFromObject(net);
    if (ballBB.intersectsBox(netBB)) {
        awardPointTo(lastHitBy === 'player' ? 'ai' : 'player');
        return;
    }

    // Ball hits player paddle
    const playerBB = new THREE.Box3().setFromObject(playerPaddle.userData.head);
    if (ballBB.intersectsBox(playerBB) && ball.userData.velocity.z > 0) {
        lastHitBy = 'player';
        ball.userData.isServing = false;

        if (isMouseDown) {
            // Smash Shot - lower Y velocity for a flatter, more aggressive arc
            ball.userData.velocity.y = 0.1;
            ball.userData.velocity.z *= -1.4; // Much faster
        } else {
            // Normal Shot
            ball.userData.velocity.y = 0.2;
            ball.userData.velocity.z *= -1.1;
        }
        
        // Clamp the ball's speed to prevent it from getting too fast, with a higher limit for smashes
        ball.userData.velocity.z = THREE.MathUtils.clamp(ball.userData.velocity.z, -0.8, 0.8);
        ball.userData.velocity.x += (playerPaddle.position.x - ball.position.x) * -0.1;
    }

    // Ball hits AI paddle
    const aiBB = new THREE.Box3().setFromObject(aiPaddle.userData.head);
    if (ballBB.intersectsBox(aiBB) && ball.userData.velocity.z < 0) {
        lastHitBy = 'ai';
        ball.userData.isServing = false;
        ball.userData.velocity.y = 0.2;
        ball.userData.velocity.z *= -1.1;
        ball.userData.velocity.z = THREE.MathUtils.clamp(ball.userData.velocity.z, -0.6, 0.6);
        ball.userData.velocity.x += (aiPaddle.position.x - ball.position.x) * -0.1;
    }

    // Ball hits table
    if (ball.userData.velocity.y < 0 && ball.position.y <= -0.75) {
        // Check if ball is within table bounds
        if (Math.abs(ball.position.x) < 5 && Math.abs(ball.position.z) < 10) {
            ball.userData.velocity.y *= -0.9; // Bounce
            ball.position.y = -0.75; // Reposition to prevent sinking

            const serverSide = server === 'player' ? 1 : -1;
            const ballSide = Math.sign(ball.position.z);

            if (ball.userData.isServing) {
                if (!ball.userData.hasBouncedOnServe) {
                    // This is the first bounce of the serve
                    if (ballSide === serverSide) {
                        // Correct first bounce on server's side
                        ball.userData.hasBouncedOnServe = true;
                    } else {
                        // Wrong first bounce on opponent's side
                        awardPointTo(server === 'player' ? 'ai' : 'player');
                    }
                } else {
                    // This is the second bounce of the serve
                    if (ballSide === -serverSide) {
                        // Correct second bounce on opponent's side
                        ball.userData.isServing = false; // Serve is now complete, rally begins
                    } else {
                        // Ball bounced twice on server's side or out
                        awardPointTo(server === 'player' ? 'ai' : 'player');
                    }
                }
            } else { // Rally phase
                const lastHitBySide = lastHitBy === 'player' ? 1 : -1;
                if (ballSide === lastHitBySide) {
                    // Player hit the ball and it bounced on their own side
                    awardPointTo(lastHitBy === 'player' ? 'ai' : 'player');
                }
                // If it bounces on the opponent's side, the rally continues
            }

        } else {
            // Ball missed the table and is about to go under
            awardPointTo(lastHitBy === 'player' ? 'ai' : 'player');
        }
    }

    renderer.render(scene, camera);
}

animate();
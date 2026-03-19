let game;

function setup() {
  createCanvas(windowWidth, windowHeight, WEBGL);
  pixelDensity(1);
  setAttributes("antialias", true);
  textFont("Arial");
  game = new Game();
}

function draw() {
  game.update();
  game.display();
}

function mousePressed() {
  game.mousePressed();
}

function mouseDragged() {
  game.mouseDragged();
}

function mouseReleased() {
  game.mouseReleased();
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight, WEBGL);
  game = new Game();
}

class Game {
  constructor() {
    this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.wave = 1;
    this.isDragging = false;

    this.ball = new StressBall(0, 0, 85);
    this.targets = [];
    this.particles = [];

    this.spawnWave();
  }

  update() {
    background(12);
    this.setupLights();

    this.updateParticles();
    this.updateTargets();
    this.updateCombo();

    this.ball.update(this.isDragging);
    this.drawShadow();

    if (this.targets.length === 0) {
      this.wave++;
      this.spawnWave();
    }
  }

  display() {
    for (const target of this.targets) target.display();
    for (const particle of this.particles) particle.display();
    this.ball.display();
    this.drawHUD();
  }

  setupLights() {
    ambientLight(80);
    directionalLight(255, 255, 255, -0.5, -0.8, -1);
    directionalLight(100, 100, 140, 0.8, 0.5, -0.3);
  }

  drawShadow() {
    push();
    translate(
      this.ball.pos.x,
      this.ball.pos.y + this.ball.radius * 1.1,
      -80
    );
    rotateX(HALF_PI);
    noStroke();
    fill(0, 0, 0, 70);
    ellipse(
      0,
      0,
      this.ball.radius * 2.15 * this.ball.squish.x,
      this.ball.radius * 1.02 * this.ball.squish.y
    );
    pop();
  }

  spawnWave() {
    this.targets = [];
    const count = min(4 + this.wave, 12);

    for (let i = 0; i < count; i++) {
      let tx, ty, tries = 0;
      do {
        tx = random(-width * 0.35, width * 0.35);
        ty = random(-height * 0.3, height * 0.3);
        tries++;
      } while (dist(tx, ty, 0, 0) < 180 && tries < 100);

      this.targets.push(new Target(tx, ty, random(22, 34)));
    }
  }

  updateTargets() {
    for (let i = this.targets.length - 1; i >= 0; i--) {
      const target = this.targets[i];
      target.update();

      if (!target.hit && this.ballHitsTarget(target)) {
        this.hitTarget(target);
      }

      if (target.dead) {
        this.targets.splice(i, 1);
      }
    }
  }

  ballHitsTarget(target) {
    return dist(
      this.ball.pos.x,
      this.ball.pos.y,
      target.x,
      target.y
    ) < this.ball.radius * 0.75 + target.r;
  }

  hitTarget(target) {
    target.hit = true;
    this.combo++;
    this.comboTimer = 90;
    this.score += 100 * this.combo;

    this.ball.rotVel.y += random(-0.08, 0.08);
    this.ball.rotVel.x += random(-0.08, 0.08);

    this.spawnBurst(target.x, target.y, color(255, 230, 120), 12);
  }

  updateParticles() {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.update();
      if (p.dead) this.particles.splice(i, 1);
    }
  }

  spawnBurst(x, y, c, count) {
    for (let i = 0; i < count; i++) {
      this.particles.push(new Particle(x, y, c));
    }
  }

  updateCombo() {
    if (this.comboTimer > 0) this.comboTimer--;
    else this.combo = 0;
  }

  drawHUD() {
    push();
    resetMatrix();
    translate(-width / 2, -height / 2);
    noLights();
    noStroke();
    fill(255);

    textAlign(LEFT, TOP);
    textSize(22);
    text(`Score: ${this.score}`, 20, 20);
    text(`Wave: ${this.wave}`, 20, 50);

    if (this.combo > 1) {
      textSize(28);
      text(`Combo x${this.combo}`, 20, 85);
    }

    textAlign(RIGHT, TOP);
    textSize(16);
    text(`Drag + throw`, width - 20, 20);
    pop();
  }

  mousePressed() {
    const mx = mouseX - width / 2;
    const my = mouseY - height / 2;

    if (this.ball.contains(mx, my)) {
      this.isDragging = true;
      this.combo = 0;
      this.ball.startDrag(mx, my);
    }
  }

  mouseDragged() {
    if (!this.isDragging) return;
    const mx = mouseX - width / 2;
    const my = mouseY - height / 2;
    this.ball.drag(mx, my);
  }

  mouseReleased() {
    if (!this.isDragging) return;
    this.isDragging = false;

    const mx = mouseX - width / 2;
    const my = mouseY - height / 2;
    this.ball.release(mx, my);
  }
}

class StressBall {
  constructor(x, y, radius) {
    this.home = createVector(x, y);
    this.pos = createVector(x, y);
    this.vel = createVector(0, 0);

    this.radius = radius;
    this.dragOffset = createVector(0, 0);

    this.squish = createVector(1, 1, 1);
    this.targetSquish = createVector(1, 1, 1);

    this.rot = createVector(0, 0, 0);
    this.rotVel = createVector(0, 0, 0);
    this.coreRot = createVector(0, 0, 0);
  }

  contains(mx, my) {
    return dist(mx, my, this.pos.x, this.pos.y) < this.radius;
  }

  startDrag(mx, my) {
    this.dragOffset.set(mx - this.pos.x, my - this.pos.y);
    this.vel.set(0, 0);
  }

  drag(mx, my) {
    const tx = mx - this.dragOffset.x;
    const ty = my - this.dragOffset.y;

    const dx = tx - this.pos.x;
    const dy = ty - this.pos.y;

    this.pos.lerp(createVector(tx, ty), 0.28);

    const d = dist(mx, my, this.pos.x, this.pos.y);
    const stretch = map(d, 0, this.radius * 2, 0, 0.38, true);
    const squash = stretch * 0.8;

    this.targetSquish.set(
      1 + stretch,
      1 - squash * 0.6,
      1 - squash * 0.35
    );

    this.rotVel.y += dx * 0.007;
    this.rotVel.x -= dy * 0.007;
  }

  release(mx, my) {
    const pmx = pmouseX - width / 2;
    const pmy = pmouseY - height / 2;

    this.vel.x = (mx - pmx) * 1.05;
    this.vel.y = (my - pmy) * 1.05;

    this.rotVel.y += this.vel.x * 0.025;
    this.rotVel.x -= this.vel.y * 0.025;
  }

  update(isDragging) {
    if (!isDragging) {
      this.updateMotion();
      this.handleWalls();
      this.targetSquish.lerp(createVector(1, 1, 1), 0.07);
    }

    this.applyVelocitySquish();
    this.squish.lerp(this.targetSquish, 0.16);

    this.rot.add(this.rotVel);
    this.rotVel.mult(0.96);
    this.coreRot.lerp(p5.Vector.mult(this.rot, 0.7), 0.08);
  }

  updateMotion() {
    this.pos.add(this.vel);
    this.vel.mult(0.993);

    const homeForce = p5.Vector.sub(this.home, this.pos).mult(0.0022);
    this.vel.add(homeForce);
  }

  applyVelocitySquish() {
    const speed = this.vel.mag();
    if (speed <= 0.5) return;

    const dir = this.vel.copy().normalize();
    const squashAmt = constrain(speed * 0.025, 0, 0.32);

    let tx = 1 + abs(dir.x) * squashAmt;
    let ty = 1 + abs(dir.y) * squashAmt;
    let tz = 1 - squashAmt * 0.5;

    if (abs(dir.x) > abs(dir.y)) ty = 1 - squashAmt;
    else tx = 1 - squashAmt;

    this.targetSquish.x = lerp(this.targetSquish.x, tx, 0.2);
    this.targetSquish.y = lerp(this.targetSquish.y, ty, 0.2);
    this.targetSquish.z = lerp(this.targetSquish.z, tz, 0.2);
  }

  handleWalls() {
    const left = -width / 2 + this.radius * this.squish.x;
    const right = width / 2 - this.radius * this.squish.x;
    const top = -height / 2 + this.radius * this.squish.y;
    const bottom = height / 2 - this.radius * this.squish.y;

    if (this.pos.x < left) {
      this.pos.x = left;
      this.wallBounce("x");
    } else if (this.pos.x > right) {
      this.pos.x = right;
      this.wallBounce("x");
    }

    if (this.pos.y < top) {
      this.pos.y = top;
      this.wallBounce("y");
    } else if (this.pos.y > bottom) {
      this.pos.y = bottom;
      this.wallBounce("y");
    }
  }

  wallBounce(axis) {
    const impact = abs(this.vel.x) + abs(this.vel.y);
    const squash = constrain(impact * 0.018, 0.12, 0.28);

    if (axis === "x") {
      this.vel.x *= -0.9;
      this.targetSquish.set(1 - squash, 1 + squash * 1.4, 1 + squash * 0.6);
      game.spawnBurst(
        this.pos.x + Math.sign(this.vel.x) * this.radius * 0.6,
        this.pos.y,
        color(255),
        10
      );
    } else {
      this.vel.y *= -0.9;
      this.targetSquish.set(1 + squash * 1.4, 1 - squash, 1 + squash * 0.6);
      game.spawnBurst(
        this.pos.x,
        this.pos.y + Math.sign(this.vel.y) * this.radius * 0.6,
        color(255),
        10
      );
    }
  }

  display() {
    push();
    translate(this.pos.x, this.pos.y, 0);
    this.drawOuterShell();
    this.drawInnerCore();
    this.drawHighlight();
    pop();
  }

  drawOuterShell() {
    push();
    rotateX(this.rot.x);
    rotateY(this.rot.y);
    rotateZ(this.rot.z);
    scale(this.squish.x, this.squish.y, this.squish.z);

    noStroke();
    specularMaterial(235);
    shininess(40);
    sphere(this.radius, 56, 40);
    pop();
  }

  drawInnerCore() {
    push();
    rotateX(this.coreRot.x);
    rotateY(this.coreRot.y);
    rotateZ(this.coreRot.z);

    noStroke();
    ambientMaterial(200);
    sphere(this.radius * 0.8, 40, 28);
    pop();
  }

  drawHighlight() {
    push();
    rotateX(this.rot.x * 0.8);
    rotateY(this.rot.y * 0.8);
    translate(-this.radius * 0.3, -this.radius * 0.3, this.radius * 0.7);

    noStroke();
    ambientMaterial(255);
    sphere(this.radius * 0.15, 20, 14);
    pop();
  }
}

class Target {
  constructor(x, y, r) {
    this.x = x;
    this.y = y;
    this.r = r;
    this.spin = random(TWO_PI);
    this.spinSpeed = random(-0.03, 0.03);
    this.scaleVal = 1;
    this.hit = false;
    this.dead = false;
  }

  update() {
    this.spin += this.spinSpeed;

    if (this.hit) {
      this.scaleVal = lerp(this.scaleVal, 0, 0.2);
      if (this.scaleVal < 0.05) this.dead = true;
    }
  }

  display() {
    push();
    translate(this.x, this.y, 0);
    rotateZ(this.spin);
    scale(this.scaleVal);

    noStroke();
    ambientMaterial(255, 220, 90);
    torus(this.r, this.r * 0.2, 14, 14);
    pop();
  }
}

class Particle {
  constructor(x, y, c) {
    this.pos = createVector(x, y, random(-20, 20));
    const a = random(TWO_PI);
    const s = random(2, 8);
    this.vel = createVector(cos(a) * s, sin(a) * s, random(-2, 2));

    this.life = 255;
    this.size = random(4, 10);
    this.c = c;
    this.dead = false;
  }

  update() {
    this.pos.add(this.vel);
    this.vel.mult(0.94);
    this.life -= 10;
    this.size *= 0.96;

    if (this.life <= 0 || this.size < 0.5) this.dead = true;
  }

  display() {
    push();
    translate(this.pos.x, this.pos.y, this.pos.z);
    noStroke();
    ambientMaterial(red(this.c), green(this.c), blue(this.c), this.life);
    sphere(this.size, 8, 6);
    pop();
  }
}

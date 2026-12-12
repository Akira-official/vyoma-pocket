/**
 * Vyoma Pocket — Confetti Particle Engine
 */
window.ConfettiEngine = (function () {
  var canvas = document.getElementById("confetti-canvas");
  var ctx = canvas ? canvas.getContext("2d") : null;
  var particles = [];
  var animationId = null;

  function resize() {
    if (!canvas) {
      canvas = document.getElementById("confetti-canvas");
      if (canvas) ctx = canvas.getContext("2d");
    }
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  window.addEventListener("resize", resize);
  window.addEventListener("DOMContentLoaded", resize);

  var colors = ["#E2560F", "#C24808", "#2D4C7C", "#2E7D50", "#FFF6D8", "#E4EEF2", "#1E1914", "#F0A070"];
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function Particle(x, y) {
    this.x = x;
    this.y = y;
    this.size = Math.random() * 8 + 5;
    this.color = colors[Math.floor(Math.random() * colors.length)];
    var angle = Math.random() * Math.PI * 2;
    var speed = Math.random() * 8 + 4;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed - 4;
    this.gravity = 0.25;
    this.rotation = Math.random() * 360;
    this.rotSpeed = (Math.random() - 0.5) * 10;
    this.opacity = 1;
    this.fade = Math.random() * 0.015 + 0.01;
  }

  Particle.prototype.update = function () {
    this.x += this.vx;
    this.y += this.vy;
    this.vy += this.gravity;
    this.vx *= 0.98;
    this.rotation += this.rotSpeed;
    this.opacity -= this.fade;
  };

  Particle.prototype.draw = function (c) {
    c.save();
    c.translate(this.x, this.y);
    c.rotate((this.rotation * Math.PI) / 180);
    c.globalAlpha = Math.max(0, this.opacity);
    c.fillStyle = this.color;
    c.fillRect(-this.size / 2, -this.size / 2, this.size, this.size);
    c.restore();
  };

  function loop() {
    if (!ctx || !canvas) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.update();
      if (p.opacity <= 0 || p.y > canvas.height) {
        particles.splice(i, 1);
      } else {
        p.draw(ctx);
      }
    }
    if (particles.length > 0) {
      animationId = requestAnimationFrame(loop);
    } else {
      animationId = null;
    }
  }

  return {
    fire: function (opt) {
      if (reduceMotion) return;
      resize();
      var x = (opt && opt.x) || window.innerWidth / 2;
      var y = (opt && opt.y) || window.innerHeight / 3;
      var count = (opt && opt.count) || 60;
      for (var i = 0; i < count; i++) {
        particles.push(new Particle(x, y));
      }
      if (!animationId) loop();
    }
  };
})();

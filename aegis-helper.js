/* AegisScan's local help guide. It uses a small keyword map and page anchors; no AI API, account or network request. */
(function () {
  'use strict';

  var launcher = document.getElementById('helpLauncher');
  var panel = document.getElementById('helpPanel');
  var closeButton = document.getElementById('helpClose');
  var form = document.getElementById('helpForm');
  var input = document.getElementById('helpQuestion');
  var results = document.getElementById('helpResults');
  if (!launcher || !panel || !form || !input || !results) return;

  var topics = [
    {
      title: 'Minecraft mods and plugins', section: '#faq-minecraft', destination: 'Read about Minecraft files',
      answer: 'Yes. AegisScan accepts Java JAR files, including Minecraft mods and plugins. Read the reasons behind a suspicious result before deciding a file is harmful.',
      keywords: ['minecraft', 'mod', 'mods', 'plugin', 'plugins', 'fabric', 'forge', 'paper', 'spigot']
    },
    {
      title: 'File privacy and deletion', section: '#faq-privacy', destination: 'See the privacy answer',
      answer: 'Your file is held briefly on the scanning machine while it is checked, then deleted. We do not keep a copy of the file or report. A small log records the time, network address and verdict.',
      keywords: ['private', 'privacy', 'kept', 'keep', 'stored', 'store', 'save', 'saved', 'delete', 'deleted', 'share', 'shared', 'upload', 'server', 'file', 'where', 'go']
    },
    {
      title: 'What AegisScan detects', section: '#faq-detection', destination: 'See what it checks for',
      answer: 'It looks for remote access trojans, token/password/wallet stealers, ransomware, downloaders, spyware, crypto miners, and code that tries to persist or spread.',
      keywords: ['detect', 'detection', 'look', 'checks', 'check for', 'find', 'trojan', 'malware', 'virus', 'ransomware', 'token', 'stealer', 'spyware', 'miner', 'wallet', 'password']
    },
    {
      title: 'Understanding scan results', section: '#faq-verdicts', destination: 'See what each verdict means',
      answer: 'Clean means nothing detected looked like a trojan. Suspicious means behaviour looked risky or unusual, but evidence was not conclusive. Malicious means it matched known trojan behaviour. Incomplete means part of the archive could not be checked.',
      keywords: ['result', 'results', 'verdict', 'clean', 'suspicious', 'malicious', 'incomplete', 'report', 'score', 'meaning', 'means', 'flagged']
    },
    {
      title: 'False positives and accuracy', section: '#faq-accuracy', destination: 'Read about scan accuracy',
      answer: 'AegisScan can miss new or heavily disguised malware, and it can flag harmless code. A clean result is not a guarantee, and a suspicious result is not proof on its own.',
      keywords: ['false', 'positive', 'false positive', 'wrong', 'mistake', 'accurate', 'accuracy', 'miss', 'missed', 'obfuscated', 'obfuscation', 'safe', 'guarantee', 'trust']
    },
    {
      title: 'Supported files and file size', section: '#faq-files', destination: 'See supported file types',
      answer: 'You can upload JAR and ZIP archives up to 50 MB. Larger files are rejected before they are uploaded.',
      keywords: ['file type', 'file types', 'type', 'format', 'jar', 'zip', 'size', 'large', 'limit', '50mb', '50 mb', 'maximum']
    },
    {
      title: 'Free checks', section: '#faq-free', destination: 'How free checks work',
      answer: 'Visitors get a few free checks, counted by network address to limit repeat use. Your remaining checks appear below the upload box. A check is only used when a scan finishes with a real verdict.',
      keywords: ['free', 'trial', 'quota', 'remaining', 'left', 'limit', 'how many', 'checks']
    },
    {
      title: 'Pricing and payment', section: '#pricing', destination: 'Go to prices and plans',
      answer: 'You can start with free checks, then choose a single check, a bundle or a monthly pass. Prices are in USD. You can pay as a guest with PayPal or a card.',
      keywords: ['price', 'prices', 'pricing', 'cost', 'money', 'pay', 'payment', 'paypal', 'card', 'buy', 'purchase', 'dollar', 'usd', 'pack', 'bundle', 'monthly', 'subscription']
    },
    {
      title: 'Licence key', section: '#licence', destination: 'Go to licence key entry',
      answer: 'Open “Already have a licence key?” below the upload area, paste your key and select “Use key”. The key is saved in this browser.',
      keywords: ['licence', 'license', 'key', 'redeem', 'activate', 'enter', 'dashboard']
    },
    {
      title: 'Does the scanner run the JAR?', section: '#faq-execution', destination: 'Read what happens to your JAR',
      answer: 'No. The JAR is read as data. Nothing inside your file is started or executed by the scanner.',
      keywords: ['run', 'execute', 'executed', 'launch', 'started', 'start', 'open']
    }
  ];

  function normalise(value) {
    return String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  }

  function scoreTopic(query, topic) {
    var q = normalise(query);
    if (!q) return 0;
    var score = 0;
    var words = q.split(/\s+/).filter(function (word) { return word.length > 1; });
    topic.keywords.forEach(function (keyword) {
      var term = normalise(keyword);
      if (!term) return;
      if (q === term) score += 8;
      else if (q.indexOf(term) !== -1) score += term.indexOf(' ') !== -1 ? 6 : 3;
      else if (term.indexOf(q) !== -1 && q.length > 3) score += 2;
      else {
        var parts = term.split(' ');
        var matched = parts.filter(function (part) { return words.indexOf(part) !== -1; }).length;
        score += matched * 1.5;
      }
    });
    if (normalise(topic.title) === q) score += 10;
    return score;
  }

  function setOpen(open) {
    panel.hidden = !open;
    launcher.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) window.setTimeout(function () { input.focus(); }, 30);
  }

  function jumpTo(section) {
    var target = document.querySelector(section);
    if (!target) return;
    setOpen(false);
    if (target.tagName && target.tagName.toLowerCase() === 'details') target.open = true;
    target.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    if (target.matches('details')) {
      var summary = target.querySelector('summary');
      if (summary) window.setTimeout(function () { summary.focus(); }, 250);
    }
  }

  function makeButton(label, section, className) {
    var button = document.createElement('button');
    button.type = 'button';
    button.className = className || '';
    button.textContent = label;
    button.addEventListener('click', function () { jumpTo(section); });
    return button;
  }

  function ask(question) {
    var query = String(question || input.value || '').trim();
    input.value = query;
    results.textContent = '';
    if (!query) {
      var empty = document.createElement('p');
      empty.className = 'help-hint';
      empty.textContent = 'Type a question or choose one of the quick topics.';
      results.appendChild(empty);
      return;
    }

    var ranked = topics.map(function (topic) {
      return { topic: topic, score: scoreTopic(query, topic) };
    }).filter(function (item) { return item.score > 0; })
      .sort(function (a, b) { return b.score - a.score; });

    if (!ranked.length) {
      var fallback = document.createElement('div');
      fallback.className = 'help-answer';
      var title = document.createElement('strong');
      title.textContent = 'I couldn’t match that question yet.';
      var copy = document.createElement('p');
      copy.textContent = 'I’m a quick on-page guide, not a live AI chat. Try asking about privacy, Minecraft mods, scan results, free checks or pricing.';
      fallback.appendChild(title);
      fallback.appendChild(copy);
      fallback.appendChild(makeButton('Browse all questions', '#faq', 'btn btn-ghost'));
      results.appendChild(fallback);
      return;
    }

    var best = ranked[0].topic;
    var answer = document.createElement('div');
    answer.className = 'help-answer';
    var heading = document.createElement('strong');
    heading.textContent = best.title;
    var text = document.createElement('p');
    text.textContent = best.answer;
    answer.appendChild(heading);
    answer.appendChild(text);
    answer.appendChild(makeButton(best.destination, best.section, 'btn btn-primary'));
    results.appendChild(answer);

    if (ranked.length > 1 && ranked[1].score >= ranked[0].score * 0.45) {
      var alternatives = document.createElement('div');
      alternatives.className = 'help-alternatives';
      var label = document.createElement('p');
      label.className = 'help-hint';
      label.textContent = 'Related topics';
      alternatives.appendChild(label);
      ranked.slice(1, 3).forEach(function (item) {
        alternatives.appendChild(makeButton(item.topic.title, item.topic.section));
      });
      results.appendChild(alternatives);
    }
  }

  launcher.addEventListener('click', function () { setOpen(panel.hidden); });
  closeButton.addEventListener('click', function () { setOpen(false); launcher.focus(); });
  form.addEventListener('submit', function (event) { event.preventDefault(); ask(input.value); });
  Array.prototype.forEach.call(document.querySelectorAll('[data-open-help]'), function (button) {
    button.addEventListener('click', function () { setOpen(true); });
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-help-query]'), function (button) {
    button.addEventListener('click', function () { setOpen(true); ask(button.getAttribute('data-help-query')); });
  });
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && !panel.hidden) { setOpen(false); launcher.focus(); }
  });
})();

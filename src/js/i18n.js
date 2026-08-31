const STRINGS = {
    pl: STRINGS_PL,
    en: STRINGS_EN
};

const LANGUAGE_KEY = 'gamebook-tracker-language';
const DEFAULT_LANGUAGE = 'pl';

const LOCALE_BY_LANG = {
    pl: 'pl-PL',
    en: 'en-GB'
};

let currentLanguage = DEFAULT_LANGUAGE;

function getStrings(lang) {
    return STRINGS[lang] || STRINGS[DEFAULT_LANGUAGE];
}

function t(key, params) {
    let str = getStrings(currentLanguage)[key];
    if (str === undefined) str = getStrings(DEFAULT_LANGUAGE)[key];
    if (str === undefined) return key;

    if (params) {
        Object.keys(params).forEach(paramKey => {
            str = str.split(`{${paramKey}}`).join(params[paramKey]);
        });
    }
    return str;
}

function getLocale() {
    return LOCALE_BY_LANG[currentLanguage] || LOCALE_BY_LANG[DEFAULT_LANGUAGE];
}

function getLanguage() {
    return currentLanguage;
}

async function initLanguage() {
    const lang = await storageGet(LANGUAGE_KEY);
    if (lang && STRINGS[lang]) currentLanguage = lang;
}

async function setLanguage(lang) {
    if (!STRINGS[lang] || lang === currentLanguage) return;
    currentLanguage = lang;
    await storageSet(LANGUAGE_KEY, lang);

    applyStaticTranslations();

    if (getCurrentScreen() === 'menu') {
        renderGameMenu();
    }
    if (getCurrentScreen() === 'graph') {
        relabelAllNodesForLanguage();
        updatePanel();
        renderCheckpointInfo();
        syncOptionsCheckboxes();
    }
    syncLanguageSwitcherUI();
}

const I18N_ATTR_TARGETS = {
    'data-i18n': 'textContent',
    'data-i18n-placeholder': 'placeholder',
    'data-i18n-title': 'title',
    'data-i18n-value': 'value'
};

function applyStaticTranslations() {
    document.documentElement.lang = currentLanguage;

    const selector = Object.keys(I18N_ATTR_TARGETS).map(attr => `[${attr}]`).join(',');
    document.querySelectorAll(selector).forEach(el => {
        for (const attr in I18N_ATTR_TARGETS) {
            if (el.hasAttribute(attr)) el[I18N_ATTR_TARGETS[attr]] = t(el.getAttribute(attr));
        }
    });

    const dicePrefix = t('panel.dicePrefix');
    document.querySelectorAll('[data-dice-sides]').forEach(el => {
        el.textContent = `${dicePrefix}${el.getAttribute('data-dice-sides')}`;
    });
}

function syncLanguageSwitcherUI() {
    const select = document.getElementById('languageSelect');
    if (select) select.value = currentLanguage;
}

function statusLabelForNode(status, comment) {
    switch (status) {
        case 'success': return t('node.label.success');
        case 'death': return t('node.label.death');
        case 'special': return comment || t('status.special.defaultComment');
        case 'start': return t('node.label.start');
        default: return null;
    }
}

function relabelAllNodesForLanguage() {
    if (typeof nodes === 'undefined') return;

    const updates = nodes.get().map(node => {
        const bracketText = statusLabelForNode(node.status, node.comment);
        const label = bracketText ? `${node.id}\n[${bracketText}]` : String(node.id);
        return { id: node.id, label: label };
    });

    if (updates.length > 0) nodes.update(updates);
}

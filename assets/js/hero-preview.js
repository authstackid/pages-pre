// The home page's "Add sign-in to an ASP.NET Core app in minutes": provider toggles that write two of the
// snippets beside them, appsettings.json and main.ts, and draw the real <authstack-sign-in> from the same
// list, between the sign-in page's title and terms line. The component comes from the UI package's UMD
// bundle (authstack-ui.umd.js) and answers hover like the real page, but does nothing.
//
// The component asks its backend for the licence state when it mounts, and asks to refresh a session.
// There is no backend behind a marketing page, so the requests under PREVIEW_BASE are answered here,
// carrying the header a licensed backend sets, and nothing leaves the page. Every other request goes
// where it was going. A press, a click or a submit stops at the preview, before the component's own
// handlers, and nothing in it takes focus: the page marks it aria-hidden, so neither a keyboard nor a screen
// reader meets controls that do nothing. `inert` would do all that, but it turns off hover too.

const PREVIEW_BASE = '/preview';

const attr = (name) => `<span class="t-attr">"${name}"</span>`;
const val = (value) => `<span class="t-val">"${value}"</span>`;
const key = (name) => `<span class="t-attr">${name}</span>`;
const str = (value) => `<span class="t-val">'${value}'</span>`;

// Each provider in the order the page lists them: its sign-in item, and its settings under "Providers" in
// appsettings.json, the ones it needs (the providers and SAML pages in the docs have them all). The sign-in
// page draws four groups, each after a divider: the social providers' buttons, the SAML provider's button,
// the magic link's form, then the passkey's button, last.
const PROVIDERS = [
    {
        id: 'google', group: 'social',
        item: { id: 'google', label: 'Continue with Google' },
        settings: [['Type', val('oidc')], ['ClientId', val('…')], ['ClientSecret', val('…')]],
    },
    {
        id: 'microsoft', group: 'social',
        item: { id: 'microsoft', label: 'Continue with Microsoft' },
        settings: [['Type', val('oidc')], ['ClientId', val('…')], ['ClientSecret', val('…')], ['Tenant', val('…')], ['EmailTrust', '[ … ]']],
    },
    {
        id: 'github', group: 'social',
        item: { id: 'github', label: 'Continue with GitHub' },
        settings: [['Type', val('oauth')], ['ClientId', val('…')], ['ClientSecret', val('…')]],
    },
    {
        id: 'acme', group: 'saml',
        item: { id: 'acme', label: 'Sign in with Acme SSO' },
        settings: [['Type', val('saml')], ['SpEntityId', val('…')], ['MetadataUrl', val('…')], ['EmailDomains', '[ … ]']],
    },
    {
        id: 'magic-link', group: 'link',
        item: { id: 'magic-link', submitLabel: 'Email me a link' },
        settings: [['FromAddress', val('…')], ['Sender', '{ … }']],
    },
    {
        id: 'passkey', group: 'passkey',
        item: { id: 'passkey', label: 'Continue with a passkey' },
        settings: [['RelyingPartyId', val('…')], ['RelyingPartyName', val('…')]],
    },
];

const DIVIDER = { item: { type: 'divider', label: 'or' } };

// The snippets, a line each, indented as a formatter would, which keeps every line inside a column's window
// from 800px up. A line's key is the entry it belongs to, so a line just added can be marked.
const line = (keyName, html) => ({ keyName, html });
const indent = (depth, html) => `${'    '.repeat(depth)}${html}`;

const settingsLines = (chosen) => [
    line(null, `${attr('AuthStack')}: {`),
    line(null, indent(1, '<span class="t-cmt">// JwtSecret, JwtIssuer,</span>')),
    line(null, indent(1, '<span class="t-cmt">// BackendUrl, FrontendUrl</span>')),
    line(null, indent(1, `${attr('Providers')}: {`)),
    ...chosen.flatMap((p, i) => [
        line(p.id, indent(2, `${attr(p.id)}: {`)),
        ...p.settings.map(([name, value], j) =>
            line(p.id, indent(3, `${attr(name)}: ${value}${j < p.settings.length - 1 ? ',' : ''}`))),
        line(p.id, indent(2, `}${i < chosen.length - 1 ? ',' : ''}`)),
    ]),
    line(null, indent(1, '}')),
    line(null, '}'),
];

// A divider fits on one line; an item with a label takes one line per setting.
const itemCode = (item) =>
{
    const settings = Object.entries(item).map(([name, value]) => `${key(name)}: ${str(value)}`);
    return item.type === 'divider'
        ? [`{ ${settings.join(', ')} },`]
        : ['{', ...settings.map((s) => indent(1, `${s},`)), '},'];
};

const itemLines = (entries) => [
    line(null, 'configure({'),
    line(null, indent(1, '<span class="t-cmt">// baseUrl and redirects</span>')),
    line(null, indent(1, `${key('signInItems')}: [`)),
    ...entries.flatMap((e) => itemCode(e.item).map((code) => line(e.id, indent(2, code)))),
    line(null, indent(1, '],')),
    line(null, '});'),
];

const realFetch = window.fetch.bind(window);

window.fetch = (input, init) =>
{
    const target = typeof input === 'string' ? input : input.url ?? String(input);
    const url = new URL(target, window.location.href);
    if (url.origin !== window.location.origin || !url.pathname.startsWith(`${PREVIEW_BASE}/`))
    {
        return realFetch(input, init);
    }

    const isProviders = url.pathname === `${PREVIEW_BASE}/providers`;
    return Promise.resolve(new Response(isProviders ? '[]' : '{}', {
        status: isProviders ? 200 : 401,
        headers: { 'Content-Type': 'application/json', 'X-AuthStack': 'ok' },
    }));
};

// Beside a magic link, the passkey item would start the browser's autofill in the link's field against
// the backend this page doesn't have, and show its error when that fails. Reporting no autofill keeps it
// to its button.
if (typeof window.PublicKeyCredential === 'function')
{
    window.PublicKeyCredential.isConditionalMediationAvailable = () => Promise.resolve(false);
}

const host = document.querySelector('[data-hero-preview]');
const ghost = document.querySelector('[data-try-ghost]');
const settingsBody = document.querySelector('[data-try-settings]');
const itemsBody = document.querySelector('[data-try-items]');
const toggles = [...document.querySelectorAll('[data-provider]')];

// The sign-in items for these providers: the social ones, SAML, the magic link, the passkey, with a divider
// between each two groups that are there. Each divider has its own key, for marking a line as new.
const GROUPS = ['social', 'saml', 'link', 'passkey'];
const entriesFor = (chosen) => GROUPS
    .map((group) => chosen.filter((p) => p.group === group))
    .filter((members) => members.length)
    .flatMap((members, i) => (i === 0 ? members : [{ id: `divider-${i}`, ...DIVIDER }, ...members]));

// A component reads the configuration when it renders, so each change configures and draws a new one.
const signInFor = (entries) =>
{
    window.AuthStack.configure({
        baseUrl: PREVIEW_BASE,
        mode: 'mpa',
        redirects: { signedIn: '/', register: '/', registered: '/' },
        signInItems: entries.map((e) => e.item),
    });
    const signIn = document.createElement('authstack-sign-in');
    signIn.setAttribute('no-redirect', '');
    signIn.className = 'rl-column rl-gap-m';
    return signIn;
};

// Until an element and everything it drew have rendered, licence answer included.
const settled = async (element) =>
{
    for (let pass = 0; pass < 3; pass++)
    {
        await element.updateComplete;
        await Promise.all([...element.querySelectorAll('*')].map((child) => child.updateComplete).filter(Boolean));
        await new Promise((resolve) => requestAnimationFrame(resolve));
    }
};

// A copy of what a component drew that never renders again: each custom element becomes a div with its
// classes and the tag name in data-tag, and ids go, so none is used twice on the page.
const freeze = (node) =>
{
    if (node.nodeType !== Node.ELEMENT_NODE) return node.cloneNode(false);
    const custom = node.localName.includes('-');
    const copy = custom ? document.createElement('div') : node.cloneNode(false);
    if (custom)
    {
        copy.className = node.className;
        copy.dataset.tag = node.localName;
    }
    copy.removeAttribute('id');
    for (const child of node.childNodes) copy.appendChild(freeze(child));
    return copy;
};

if (host && ghost && settingsBody && itemsBody && window.AuthStack)
{
    const still = (event) =>
    {
        event.preventDefault();
        event.stopPropagation();
    };
    for (const type of ['mousedown', 'click', 'submit']) host.addEventListener(type, still, true);

    // Each draw adds new controls, which leave the tab order, and the email field takes no typing.
    const unfocusable = () =>
    {
        for (const control of host.querySelectorAll('button, input, a, [tabindex]'))
        {
            control.tabIndex = -1;
            if (control.localName === 'input') control.readOnly = true;
        }
    };
    new MutationObserver(unfocusable).observe(host, { childList: true, subtree: true });

    // The keys of the lines drawn last time, so a line that is new can be marked as it appears.
    let shown = null;

    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const render = (body, lines) =>
    {
        body.innerHTML = lines
            .map(({ keyName, html }) =>
            {
                const isNew = shown !== null && keyName !== null && !shown.has(keyName);
                return `<span class="try-line${isNew ? ' try-line--new' : ''}">${html}</span>`;
            })
            .join('');

        // The snippet scrolls past its window's lines (site.css), and fades at an edge with lines past it. The
        // lines just added, from the first to the last, are brought clear of both fades, or, taller than
        // that, shown from their first line.
        const added = body.querySelectorAll('.try-line--new');
        if (added.length)
        {
            const top = added[0].offsetTop;
            const bottom = added[added.length - 1].offsetTop + added[added.length - 1].offsetHeight;
            const fits = bottom - top <= body.clientHeight - 2 * fade();
            let target = body.scrollTop;
            if (top < body.scrollTop + fade() || !fits) target = top - fade();
            else if (bottom > body.scrollTop + body.clientHeight - fade()) target = bottom - body.clientHeight + fade();
            if (target !== body.scrollTop) body.scrollTo({ top: target, behavior: smooth ? 'smooth' : 'auto' });
        }
        markEdges(body);
    };

    // The fade's depth, which site.css sets as 2.5rem on .try-scroll--more-above and --more-below.
    const fade = () => 2.5 * parseFloat(getComputedStyle(document.documentElement).fontSize);

    // Which edges of a scrolling snippet have lines past them, for site.css to fade.
    const markEdges = (body) =>
    {
        body.classList.toggle('try-scroll--more-above', body.scrollTop > 1);
        body.classList.toggle('try-scroll--more-below', body.scrollTop + body.clientHeight < body.scrollHeight - 1);
    };
    for (const body of [settingsBody, itemsBody])
    {
        body.addEventListener('scroll', () => markEdges(body), { passive: true });
    }

    const draw = () =>
    {
        const chosen = PROVIDERS.filter((p) =>
            toggles.find((t) => t.dataset.provider === p.id)?.getAttribute('aria-pressed') === 'true');
        const entries = entriesFor(chosen);

        render(settingsBody, settingsLines(chosen));
        render(itemsBody, itemLines(entries));
        shown = new Set(entries.map((e) => e.id));
        host.replaceChildren(signInFor(entries));
    };

    for (const toggle of toggles)
    {
        toggle.addEventListener('click', () =>
        {
            const on = toggle.getAttribute('aria-pressed') === 'true';
            // The page keeps one provider other than the passkey on, as AuthStack does: a person signs in
            // that way first, which proves their address, then adds a passkey.
            const others = toggles.filter((t) => t.dataset.provider !== 'passkey' && t.getAttribute('aria-pressed') === 'true');
            if (on && toggle.dataset.provider !== 'passkey' && others.length === 1) return;
            toggle.setAttribute('aria-pressed', String(!on));
            draw();
        });
    }

    // The sign-in page with every provider on, drawn out of sight and frozen, holds the stage at its height
    // at any width. Then the chosen providers are drawn over it.
    const everything = signInFor(entriesFor(PROVIDERS));
    ghost.replaceChildren(everything);
    settled(everything)
        .then(() => ghost.replaceChildren(...[...everything.childNodes].map(freeze)))
        .catch(() => ghost.replaceChildren())
        .finally(draw);
}

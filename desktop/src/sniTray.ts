import dbus from 'dbus-next';
import type { MenuItemConstructorOptions, NativeImage } from 'electron';

/*
 * A StatusNotifierItem of our own: Electron's Tray on Linux reports neither the
 * middle click nor the wheel.
 */
const { Interface } = dbus.interface;
const { Variant } = dbus;

export interface SniHandlers {
  activate(): void;
  middleClick(): void;
  wheel(up: boolean): void;
}

type Layout = [number, Record<string, unknown>, unknown[]];

function pixmaps(image: NativeImage) {
  return [22, 44].map((size) => {
    const bgra = image.resize({ width: size, height: size, quality: 'best' }).toBitmap();
    bgra.swap32(); // BGRA → ARGB in network byte order
    return [size, size, bgra];
  });
}

export function createSniTray(icon: NativeImage, handlers: SniHandlers) {
  const bus = dbus.sessionBus();
  const name = `org.kde.StatusNotifierItem-${process.pid}-1`;
  let tooltip = 'BitChord';
  let pix = pixmaps(icon);
  let items: MenuItemConstructorOptions[] = [];
  // Ids are never reused: the panel keeps what an id was (a separator stays one).
  let lastId = 0;
  let shownMenu = '';
  let byId = new Map<number, MenuItemConstructorOptions>();
  let revision = 1;
  let travelled = 0;

  function layout(): Layout {
    byId = new Map();
    const node = (item: MenuItemConstructorOptions): Layout => {
      const own = ++lastId;
      byId.set(own, item);
      const children = Array.isArray(item.submenu) ? item.submenu : [];
      const props: Record<string, unknown> = {};
      if (item.type === 'separator') props.type = new Variant('s', 'separator');
      else props.label = new Variant('s', (item.label ?? '').replace(/_/g, '__'));
      if (item.enabled === false) props.enabled = new Variant('b', false);
      if (item.visible === false) props.visible = new Variant('b', false);
      if (item.type === 'checkbox' || item.type === 'radio') {
        props['toggle-type'] = new Variant('s', item.type === 'radio' ? 'radio' : 'checkmark');
        props['toggle-state'] = new Variant('i', item.checked ? 1 : 0);
      }
      if (children.length) props['children-display'] = new Variant('s', 'submenu');
      return [own, props, children.map((c) => new Variant('(ia{sv}av)', node(c)))];
    };
    const root = { 'children-display': new Variant('s', 'submenu') };
    return [0, root, items.map((i) => new Variant('(ia{sv}av)', node(i)))];
  }
  let current = layout();

  class Item extends Interface {
    Category = 'ApplicationStatus';
    Id = 'bitchord-pc';
    Title = 'BitChord';
    Status = 'Active';
    ItemIsMenu = false;
    Menu = '/MenuBar';
    get IconPixmap() {
      return pix;
    }
    get ToolTip() {
      return ['', [], 'BitChord', tooltip];
    }
    Activate() {
      handlers.activate();
    }
    SecondaryActivate() {
      handlers.middleClick();
    }
    ContextMenu() {}
    Scroll(delta: number, orientation: string) {
      if (orientation.toLowerCase() !== 'vertical') return;
      // One notch is 120; touchpads send smaller amounts that add up.
      travelled += delta;
      if (Math.abs(travelled) < 120) return;
      handlers.wheel(travelled > 0);
      travelled = 0;
    }
    NewIcon() {}
    NewToolTip() {}
  }

  class DbusMenu extends Interface {
    Version = 3;
    Status = 'normal';
    GetLayout() {
      return [revision, current];
    }
    GetGroupProperties(ids: number[]) {
      const all: [number, Record<string, unknown>][] = [];
      const walk = ([id, props, children]: Layout) => {
        if (!ids.length || ids.includes(id)) all.push([id, props]);
        children.forEach((c) => walk((c as { value: Layout }).value));
      };
      walk(current);
      return all;
    }
    Event(id: number, type: string) {
      if (type !== 'clicked') return;
      const item = byId.get(id);
      (item?.click as ((i: unknown) => void) | undefined)?.(item);
    }
    AboutToShow() {
      return false;
    }
    LayoutUpdated() {
      return [++revision, 0];
    }
  }

  const read = (signature: string) => ({ signature, access: 'read' as const });
  Item.configureMembers({
    properties: {
      Category: read('s'), Id: read('s'), Title: read('s'), Status: read('s'),
      ItemIsMenu: read('b'), Menu: read('o'), IconPixmap: read('a(iiay)'), ToolTip: read('(sa(iiay)ss)'),
    },
    methods: {
      Activate: { inSignature: 'ii' }, SecondaryActivate: { inSignature: 'ii' },
      ContextMenu: { inSignature: 'ii' }, Scroll: { inSignature: 'is' },
    },
    signals: { NewIcon: { signature: '' }, NewToolTip: { signature: '' } },
  });
  DbusMenu.configureMembers({
    properties: { Version: read('u'), Status: read('s') },
    methods: {
      GetLayout: { inSignature: 'iias', outSignature: 'u(ia{sv}av)' },
      GetGroupProperties: { inSignature: 'aias', outSignature: 'a(ia{sv})' },
      Event: { inSignature: 'isvu' },
      AboutToShow: { inSignature: 'i', outSignature: 'b' },
    },
    signals: { LayoutUpdated: { signature: 'ui' } },
  });

  const item = new Item('org.kde.StatusNotifierItem');
  const menu = new DbusMenu('com.canonical.dbusmenu');
  const register = () =>
    bus.call(
      new dbus.Message({
        destination: 'org.kde.StatusNotifierWatcher',
        path: '/StatusNotifierWatcher',
        interface: 'org.kde.StatusNotifierWatcher',
        member: 'RegisterStatusNotifierItem',
        signature: 's',
        body: [name],
      }),
    );
  const warn = (error: unknown) => console.warn('BitChord: tray:', error);
  bus.on('error', warn);
  void (async () => {
    bus.export('/StatusNotifierItem', item);
    bus.export('/MenuBar', menu);
    await bus.requestName(name, 0);
    // Register again when the panel restarts.
    const daemon = await bus.getProxyObject('org.freedesktop.DBus', '/org/freedesktop/DBus');
    daemon.getInterface('org.freedesktop.DBus').on('NameOwnerChanged', (owned: string, _old: string, next: string) => {
      if (owned === 'org.kde.StatusNotifierWatcher' && next) register().catch(warn);
    });
    await register();
  })().catch(warn);

  return {
    setToolTip(text: string) {
      if (text === tooltip) return;
      tooltip = text;
      item.NewToolTip();
    },
    update(image: NativeImage, template: MenuItemConstructorOptions[]) {
      pix = pixmaps(image);
      item.NewIcon();
      const next = JSON.stringify(template);
      if (next === shownMenu) return;
      shownMenu = next;
      items = template;
      current = layout();
      menu.LayoutUpdated();
    },
    destroy() {
      bus.disconnect();
    },
    getBounds: () => ({ x: 0, y: 0, width: 0, height: 0 }),
  };
}

export type SniTray = ReturnType<typeof createSniTray>;

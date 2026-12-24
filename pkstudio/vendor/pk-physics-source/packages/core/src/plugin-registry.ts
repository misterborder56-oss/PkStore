export interface PhysicsPlugin<Context> {
  readonly id: string;
  readonly version: string;
  install(context: Context): void;
  uninstall?(context: Context): void;
}

/**
 * Small lifecycle registry. Contexts should expose only the capabilities a plugin needs.
 * JavaScript plugins execute in-process and are trusted code; this registry is not a sandbox.
 */
export class PluginRegistry<Context> {
  private readonly installedPlugins = new Map<string, PhysicsPlugin<Context>>();

  public get size(): number {
    return this.installedPlugins.size;
  }

  public register(plugin: PhysicsPlugin<Context>, context: Context): void {
    if (plugin.id.trim().length === 0) throw new TypeError("Plugin id cannot be empty.");
    if (plugin.version.trim().length === 0) throw new TypeError("Plugin version cannot be empty.");
    if (this.installedPlugins.has(plugin.id)) {
      throw new Error(`Plugin '${plugin.id}' is already registered.`);
    }

    plugin.install(context);
    this.installedPlugins.set(plugin.id, plugin);
  }

  public unregister(id: string, context: Context): boolean {
    const plugin = this.installedPlugins.get(id);
    if (!plugin) return false;

    plugin.uninstall?.(context);
    return this.installedPlugins.delete(id);
  }

  public get(id: string): PhysicsPlugin<Context> | undefined {
    return this.installedPlugins.get(id);
  }

  public list(): readonly PhysicsPlugin<Context>[] {
    return [...this.installedPlugins.values()];
  }
}

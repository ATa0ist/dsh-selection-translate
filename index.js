/** Host half of the selection translation bundle; the Client module owns the UI. */
import { createConfigHandler, createTranslateHandler, normalizeConfig } from './host.js'

/** The routes need the browser HTTP carrier. */
export const inject = ['webServer']

/**
 * Register the owner-only configuration and translation routes.
 * @param ctx - Host plugin context.
 * @param config - bundle row configuration.
 */
export function apply(ctx, config) {
  const settings = normalizeConfig(config)
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: '/selection-translate/config',
    auth: 'required',
    handler: createConfigHandler(settings),
  }), 'selection-translate: GET /selection-translate/config')
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: '/selection-translate/translate',
    auth: 'required',
    handler: createTranslateHandler(settings),
  }), 'selection-translate: POST /selection-translate/translate')
}

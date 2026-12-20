/* eslint-disable */

// @ts-nocheck

// noinspection JSUnusedGlobalSymbols

import { Route as rootRouteImport } from './routes/__root'
import { Route as IndexRouteImport } from './routes/index'
import { Route as RoteiroRouteImport } from './routes/roteiro'
import { Route as SitemapDotxmlRouteImport } from './routes/sitemap[.]xml'
import { Route as SugerirRouteImport } from './routes/sugerir'
import { Route as AdminCuradoriaRouteImport } from './routes/admin/curadoria'
import { Route as ConcelhoSlugRouteImport } from './routes/concelho.$slug'
import { Route as DistritoSlugRouteImport } from './routes/distrito.$slug'
import { Route as EmpresasIndexRouteImport } from './routes/empresas.index'
import { Route as EmpresasSlugRouteImport } from './routes/empresas.$slug'
import { Route as ExperienciasIndexRouteImport } from './routes/experiencias.index'
import { Route as ExperienciasSlugRouteImport } from './routes/experiencias.$slug'
import { Route as LocaisPlaceIdRouteImport } from './routes/locais.$placeId'
import { Route as LocalSlugRouteImport } from './routes/local.$slug'
import { Route as ApiPublicAprovarEmpresaRouteImport } from './routes/api/public/aprovar-empresa'

const IndexRoute = IndexRouteImport.update({
  id: '/',
  path: '/',
  getParentRoute: () => rootRouteImport,
} as any)
const RoteiroRoute = RoteiroRouteImport.update({
  id: '/roteiro',
  path: '/roteiro',
  getParentRoute: () => rootRouteImport,
} as any)
const SitemapDotxmlRoute = SitemapDotxmlRouteImport.update({
  id: '/sitemap.xml',
  path: '/sitemap.xml',
  getParentRoute: () => rootRouteImport,
} as any)
const SugerirRoute = SugerirRouteImport.update({
  id: '/sugerir',
  path: '/sugerir',
  getParentRoute: () => rootRouteImport,
} as any)
const AdminCuradoriaRoute = AdminCuradoriaRouteImport.update({
  id: '/admin/curadoria',
  path: '/admin/curadoria',
  getParentRoute: () => rootRouteImport,
} as any)
const ConcelhoSlugRoute = ConcelhoSlugRouteImport.update({
  id: '/concelho/$slug',
  path: '/concelho/$slug',
  getParentRoute: () => rootRouteImport,
} as any)
const DistritoSlugRoute = DistritoSlugRouteImport.update({
  id: '/distrito/$slug',
  path: '/distrito/$slug',
  getParentRoute: () => rootRouteImport,
} as any)
const EmpresasIndexRoute = EmpresasIndexRouteImport.update({
  id: '/empresas/',
  path: '/empresas/',
  getParentRoute: () => rootRouteImport,
} as any)
const EmpresasSlugRoute = EmpresasSlugRouteImport.update({
  id: '/empresas/$slug',
  path: '/empresas/$slug',
  getParentRoute: () => rootRouteImport,
} as any)
const ExperienciasIndexRoute = ExperienciasIndexRouteImport.update({
  id: '/experiencias/',
  path: '/experiencias/',
  getParentRoute: () => rootRouteImport,
} as any)
const ExperienciasSlugRoute = ExperienciasSlugRouteImport.update({
  id: '/experiencias/$slug',
  path: '/experiencias/$slug',
  getParentRoute: () => rootRouteImport,
} as any)
const LocaisPlaceIdRoute = LocaisPlaceIdRouteImport.update({
  id: '/locais/$placeId',
  path: '/locais/$placeId',
  getParentRoute: () => rootRouteImport,
} as any)
const LocalSlugRoute = LocalSlugRouteImport.update({
  id: '/local/$slug',
  path: '/local/$slug',
  getParentRoute: () => rootRouteImport,
} as any)
const ApiPublicAprovarEmpresaRoute = ApiPublicAprovarEmpresaRouteImport.update({
  id: '/api/public/aprovar-empresa',
  path: '/api/public/aprovar-empresa',
  getParentRoute: () => rootRouteImport,
} as any)
export interface FileRoutesByFullPath {
  '/': typeof IndexRoute
  '/roteiro': typeof RoteiroRoute
  '/sitemap.xml': typeof SitemapDotxmlRoute
  '/sugerir': typeof SugerirRoute
  '/admin/curadoria': typeof AdminCuradoriaRoute
  '/concelho/$slug': typeof ConcelhoSlugRoute
  '/distrito/$slug': typeof DistritoSlugRoute
  '/empresas/$slug': typeof EmpresasSlugRoute
  '/experiencias/$slug': typeof ExperienciasSlugRoute
  '/locais/$placeId': typeof LocaisPlaceIdRoute
  '/local/$slug': typeof LocalSlugRoute
  '/empresas/': typeof EmpresasIndexRoute
  '/experiencias/': typeof ExperienciasIndexRoute
  '/api/public/aprovar-empresa': typeof ApiPublicAprovarEmpresaRoute
}
export interface FileRoutesByTo {
  '/': typeof IndexRoute
  '/roteiro': typeof RoteiroRoute
  '/sitemap.xml': typeof SitemapDotxmlRoute
  '/sugerir': typeof SugerirRoute
  '/admin/curadoria': typeof AdminCuradoriaRoute
  '/concelho/$slug': typeof ConcelhoSlugRoute
  '/distrito/$slug': typeof DistritoSlugRoute
  '/empresas/$slug': typeof EmpresasSlugRoute
  '/experiencias/$slug': typeof ExperienciasSlugRoute
  '/locais/$placeId': typeof LocaisPlaceIdRoute
  '/local/$slug': typeof LocalSlugRoute
  '/empresas': typeof EmpresasIndexRoute
  '/experiencias': typeof ExperienciasIndexRoute
  '/api/public/aprovar-empresa': typeof ApiPublicAprovarEmpresaRoute
}
export interface FileRoutesById {
  __root__: typeof rootRouteImport
  '/': typeof IndexRoute
  '/roteiro': typeof RoteiroRoute
  '/sitemap.xml': typeof SitemapDotxmlRoute
  '/sugerir': typeof SugerirRoute
  '/admin/curadoria': typeof AdminCuradoriaRoute
  '/concelho/$slug': typeof ConcelhoSlugRoute
  '/distrito/$slug': typeof DistritoSlugRoute
  '/empresas/$slug': typeof EmpresasSlugRoute
  '/experiencias/$slug': typeof ExperienciasSlugRoute
  '/locais/$placeId': typeof LocaisPlaceIdRoute
  '/local/$slug': typeof LocalSlugRoute
  '/empresas/': typeof EmpresasIndexRoute
  '/experiencias/': typeof ExperienciasIndexRoute
  '/api/public/aprovar-empresa': typeof ApiPublicAprovarEmpresaRoute
}
export interface FileRouteTypes {
  fileRoutesByFullPath: FileRoutesByFullPath
  fullPaths:
    | '/'
    | '/roteiro'
    | '/sitemap.xml'
    | '/sugerir'
    | '/admin/curadoria'
    | '/concelho/$slug'
    | '/distrito/$slug'
    | '/empresas/$slug'
    | '/experiencias/$slug'
    | '/locais/$placeId'
    | '/local/$slug'
    | '/empresas/'
    | '/experiencias/'
    | '/api/public/aprovar-empresa'
  fileRoutesByTo: FileRoutesByTo
  to:
    | '/'
    | '/roteiro'
    | '/sitemap.xml'
    | '/sugerir'
    | '/admin/curadoria'
    | '/concelho/$slug'
    | '/distrito/$slug'
    | '/empresas/$slug'
    | '/experiencias/$slug'
    | '/locais/$placeId'
    | '/local/$slug'
    | '/empresas'
    | '/experiencias'
    | '/api/public/aprovar-empresa'
  id:
    | '__root__'
    | '/'
    | '/roteiro'
    | '/sitemap.xml'
    | '/sugerir'
    | '/admin/curadoria'
    | '/concelho/$slug'
    | '/distrito/$slug'
    | '/empresas/$slug'
    | '/experiencias/$slug'
    | '/locais/$placeId'
    | '/local/$slug'
    | '/empresas/'
    | '/experiencias/'
    | '/api/public/aprovar-empresa'
  fileRoutesById: FileRoutesById
}
export interface RootRouteChildren {
  IndexRoute: typeof IndexRoute
  RoteiroRoute: typeof RoteiroRoute
  SitemapDotxmlRoute: typeof SitemapDotxmlRoute
  SugerirRoute: typeof SugerirRoute
  AdminCuradoriaRoute: typeof AdminCuradoriaRoute
  ConcelhoSlugRoute: typeof ConcelhoSlugRoute
  DistritoSlugRoute: typeof DistritoSlugRoute
  EmpresasSlugRoute: typeof EmpresasSlugRoute
  ExperienciasSlugRoute: typeof ExperienciasSlugRoute
  LocaisPlaceIdRoute: typeof LocaisPlaceIdRoute
  LocalSlugRoute: typeof LocalSlugRoute
  EmpresasIndexRoute: typeof EmpresasIndexRoute
  ExperienciasIndexRoute: typeof ExperienciasIndexRoute
  ApiPublicAprovarEmpresaRoute: typeof ApiPublicAprovarEmpresaRoute
}

declare module '@tanstack/react-router' {
  interface FileRoutesByPath {
    '/': {
      id: '/'
      path: '/'
      fullPath: '/'
      preLoaderRoute: typeof IndexRouteImport
      parentRoute: typeof rootRouteImport
    }
    '/roteiro': {
      id: '/roteiro'
      path: '/roteiro'
      fullPath: '/roteiro'
      preLoaderRoute: typeof RoteiroRouteImport
      parentRoute: typeof rootRouteImport
    }
    '/sitemap.xml': {
      id: '/sitemap.xml'
      path: '/sitemap.xml'
      fullPath: '/sitemap.xml'
      preLoaderRoute: typeof SitemapDotxmlRouteImport
      parentRoute: typeof rootRouteImport
    }
    '/sugerir': {
      id: '/sugerir'
      path: '/sugerir'
      fullPath: '/sugerir'
      preLoaderRoute: typeof SugerirRouteImport
      parentRoute: typeof rootRouteImport
    }
    '/admin/curadoria': {
      id: '/admin/curadoria'
      path: '/admin/curadoria'
      fullPath: '/admin/curadoria'
      preLoaderRoute: typeof AdminCuradoriaRouteImport
      parentRoute: typeof rootRouteImport
    }
    '/concelho/$slug': {
      id: '/concelho/$slug'
      path: '/concelho/$slug'
      fullPath: '/concelho/$slug'
      preLoaderRoute: typeof ConcelhoSlugRouteImport
      parentRoute: typeof rootRouteImport
    }
    '/distrito/$slug': {
      id: '/distrito/$slug'
      path: '/distrito/$slug'
      fullPath: '/distrito/$slug'
      preLoaderRoute: typeof DistritoSlugRouteImport
      parentRoute: typeof rootRouteImport
    }
    '/empresas/': {
      id: '/empresas/'
      path: '/empresas'
      fullPath: '/empresas/'
      preLoaderRoute: typeof EmpresasIndexRouteImport
      parentRoute: typeof rootRouteImport
    }
    '/empresas/$slug': {
      id: '/empresas/$slug'
      path: '/empresas/$slug'
      fullPath: '/empresas/$slug'
      preLoaderRoute: typeof EmpresasSlugRouteImport
      parentRoute: typeof rootRouteImport
    }
    '/experiencias/': {
      id: '/experiencias/'
      path: '/experiencias'
      fullPath: '/experiencias/'
      preLoaderRoute: typeof ExperienciasIndexRouteImport
      parentRoute: typeof rootRouteImport
    }
    '/experiencias/$slug': {
      id: '/experiencias/$slug'
      path: '/experiencias/$slug'
      fullPath: '/experiencias/$slug'
      preLoaderRoute: typeof ExperienciasSlugRouteImport
      parentRoute: typeof rootRouteImport
    }
    '/locais/$placeId': {
      id: '/locais/$placeId'
      path: '/locais/$placeId'
      fullPath: '/locais/$placeId'
      preLoaderRoute: typeof LocaisPlaceIdRouteImport
      parentRoute: typeof rootRouteImport
    }
    '/local/$slug': {
      id: '/local/$slug'
      path: '/local/$slug'
      fullPath: '/local/$slug'
      preLoaderRoute: typeof LocalSlugRouteImport
      parentRoute: typeof rootRouteImport
    }
    '/api/public/aprovar-empresa': {
      id: '/api/public/aprovar-empresa'
      path: '/api/public/aprovar-empresa'
      fullPath: '/api/public/aprovar-empresa'
      preLoaderRoute: typeof ApiPublicAprovarEmpresaRouteImport
      parentRoute: typeof rootRouteImport
    }
  }
}

const rootRouteChildren: RootRouteChildren = {
  IndexRoute: IndexRoute,
  RoteiroRoute: RoteiroRoute,
  SitemapDotxmlRoute: SitemapDotxmlRoute,
  SugerirRoute: SugerirRoute,
  AdminCuradoriaRoute: AdminCuradoriaRoute,
  ConcelhoSlugRoute: ConcelhoSlugRoute,
  DistritoSlugRoute: DistritoSlugRoute,
  EmpresasSlugRoute: EmpresasSlugRoute,
  ExperienciasSlugRoute: ExperienciasSlugRoute,
  LocaisPlaceIdRoute: LocaisPlaceIdRoute,
  LocalSlugRoute: LocalSlugRoute,
  EmpresasIndexRoute: EmpresasIndexRoute,
  ExperienciasIndexRoute: ExperienciasIndexRoute,
  ApiPublicAprovarEmpresaRoute: ApiPublicAprovarEmpresaRoute,
}
export const routeTree = rootRouteImport
  ._addFileChildren(rootRouteChildren)
  ._addFileTypes<FileRouteTypes>()

import type { getRouter } from './router.tsx'
import type { startInstance } from './start.ts'
declare module '@tanstack/react-start' {
  interface Register {
    ssr: true
    router: Awaited<ReturnType<typeof getRouter>>
    config: Awaited<ReturnType<typeof startInstance.getOptions>>
  }
}

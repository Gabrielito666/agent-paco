# Paco

la idea es que este sea un paco (carabinero) de mis agentes. que se ejecute y analice un proyecto en busqueda de errores. si pasa sin mas todo bien, si retorna error el agente se entera y corrige.

La idea es que sea una suerte de linter más especifico y especializado.

## Tipos de Checker

Existen 2 tipos de checker, los File Checker y los Folder Checker. Ambos reciben un target como parámetro de validate: el de file expone `text`, `buffer` y `path` (se leen de forma perezosa al primer acceso), el de folder solo `path`. Ambos también exponen `args`, los argumentos declarados en la configuración tras los dos puntos, separados por comas (ej: `class:singleton`). Mas adelante mostraré como crear checkers, pero luego de revisar algun aspecto específico retornan una señal positiva o negativa. En caso de ser negativa paco terminará con codigo de error. Al ejecutar paco en la terminal se lanzaran todos los checkers en cascada en busqueda de posibles problemas.

## Configuración:

__agent-paco.xml__
```xml
<paco>
<import "./.paco-checkers/mi-checker.js ./.paco-checkers-2/*.js" "$packages/mi-package"/>
<cwd checkers="var-names comillas-dobles" spread="js mjs cjs jsx">
    <src>
        <backend checkers="cjs standart-algo">
            <core checkers="index class:singleton" />
            <commands checkers="list class" />
            <util checkers="index class" omit="standart-algo" />
        </backend>
        <frontend checkers="mjs">
            <components checkers="list function" />
            <hooks checkers="list function mi-checker" />
        </frontend>
    </src>
    <views>
        <layout.jsx checkers="lex-press" />
        <page.jsx checkers="lex-press" />
        <other-page>
            <*.jsx checkers="custom"/>
        </other-page>
    </views>
</cwd>
</paco>
```
o
__agent-paco.json__
```json
{
    "import": [
        "./.paco-checkers/mi-checker.js",
        "./.paco-checkers-2/*.js",
        "$packages/mi-package"
    ],
    "cwd": {
        "$checkers": ["cjs", "standart-algo"],
        "$spread": ["js", "mjs", "cjs", "jsx"],
         "src": {
            "backend": {
                "$checkers": ["cjs", "standart-algo"],
                "core": {
                    "$checkers": ["index", "class:singleton"]
                },
                "commands": {
                    "$checkers": ["list", "class"]
                },
                "util": {
                    "$checkers": ["index", "class"],
                    "$omit": ["standart-algo"]
                }
            },
            "frontend": {
                "$checkers": ["mjs"],
                "components": {
                    "$checkers": ["list", "function"]
                },
                "hooks": {
                    "$checkers": ["list", "function", "mi-checker"]
                }
            }
         },
        "views": {
            "layout.jsx": {
                "$checkers": ["lex-press"]
            },
            "page.jsx": {
                "$checkers": ["lex-press"]
            },
            "other-page": {
                "*.jsx": {
                    "$checkers": ["custom"]
                }
            }
        }
    }
}
```
Los folder checkers no se propagan a carpetas hijas
Los file checkers se propagan hacia los archivos internos. (omit lo quita de algun hijo).

Paco no valida si la estructura de archivos coincide de forma exacta con lo propuesto. Si algun archivo falta avisa, pero para validar estructuras estan los checkers y no la configuración. Esta configuración solo indica a paco que checkers debe propagar a que carpetas y archivos y luego ejecuta los que coincidan con lo expuesto en la configuración. 

Si quieres una configuración de carpetas estrictas y con ciertos tipos de archivo puedes crear un checker que revise la estructura de archivos tal como la quieres y añadirlo como checker de cwd.

Spread es un atributo que indica que extensión hay que considerar. Puesto en cwd indica las extensiones que se buscaran, el resto se ignoraran. Esto te permite validar solo los tipos de archivo que te importan. Por lo general no es necesario ponerlo porque por defecto se considera un listado de extensiones de texto plano para proyectos en distintos lenguajes. Pero puede ser útil en algunos proyectos que compartan diferentes lenguajes en una misma carpeta o quieran explicitar algo específico.

El archivo de configuración soporta la sintaxis de linux con `*.ext` o `**/*.ext` para mayor flexibilidad de uso.
# uso.

en un script de tu package.json puedes poner algo tipo `build: agent-paco && ...` y listo
el comando ejecutará paco antes de esbuild o lo que sea que hagas y en caso de detectar un error parará y pedirá que lo corrijas.

El cli vendrá con una serie de checkers por defecto que se podran utilizar sin tener que escribirlos.

## Checkers por defecto

| Checker | Args | Que hace |
|---|---|---|
| `ext` | lista de extensiones, ej: `ext:js,mjs` | Rechaza archivos cuya extensión no está en la lista |
| `kr` | — | Estilo K&R: llave de bloque en la línea del header, `} else {`, espacio antes de la llave |
| `allman` | — | Estilo Allman: llave sola en su línea, `else`/`catch`/`finally` en la línea del `}` siguiente |
| `lito-style` | — | Allman en bloques lógicos, K&R en literales de objeto |
| `quotes` | `single` o `double` | Comillas consistentes (la alternativa solo si el contenido necesita la preferida) |
| `indent` | `tab` o `<N>s`, ej: `indent:3s` | Unidad de indentación consistente, sin mezcla y sin líneas con solo espacios |
| `strict-equal` | — | Prohíbe `==` y `!=` |
| `no-var` | — | Prohíbe `var` |
| `header` | — | El archivo debe comenzar con un bloque de comentario conteniendo `@file` |
| `max-lines` | cantidad, ej: `max-lines:120` | Rechaza archivos con más líneas que el límite (cuenta todas, incluidas vacías y comentarios) |
| `naming` | `camel` o `snake` | Convención de nombres: variables, propiedades, miembros, métodos y parámetros en el estilo elegido; UPPER_SNAKE solo a nivel de módulo; PascalCase para clases, factories (`return new`) y requires |
| `types` | — | Diagnósticos de TypeScript (`checkJs`) con los códigos y textos exactos de `tsc`/`tsserver`: `TS2411: ...`. Requiere `typescript` como devDependency; usa el `tsconfig.json`/`jsconfig.json` más cercano hacia arriba y omite archivos fuera del programa |

Los checkers basados en AST (`kr`, `allman`, `lito-style`, `quotes`, `strict-equal`, `no-var`) solo analizan `.js`/`.mjs`/`.cjs`; si el archivo no parsea, el error de sintaxis se reporta como violación.

## como crear un checker.

para un checker de file:

```javascript
const FileChecker = require("agent-paco/file-checker");

class MyChecker extends FileChecker
{
    constructor()
    {
        super("my-checker");
    }
    validate(target)
    {
        if(target.text.includes("const Pig = ")) return new FileChecker.Message.Error("The constants mussn't be Pig");
        return;
    }
}
module.exports = MyChecker;
```

para uno de folder
```javascript
const FolderChecker = require("agent-paco/folder-checker");
const fs = require("fs");
class MyOtherChecker extends FolderChecker
{
    constructor()
    {
        super("my-other-checker");
    }
    async validate(target)
    {
        if((await fs.readdir(target.absolute)).includes("pig.js")) return new FolderChecker.Message.Error("A file has pig.js name.");
        return;
    }
}
module.exports = MyOtherChecker;
```

## Como crear una suite de checkers en github o npm

Para ello debes crear un proyecto node y en el package.json debes incluir en el campo exports toda la suite de checkers y debe incluir agent-paco como peerDependencies, esto tambien es importante para que el sistema funcione.
```json
{
    "name": "mi-paquete",
    ...,
    "exports": {
        "./checker1": "./checkers/checker1.js",
        "./checker2": "./checkers/checker2.js"
    },
    ...
    "peerDependencies": {
        "agent-paco": "v1.0.0"
    }
}
```

Luego puedes publicarlo en npm o en github simplemente. Lo instalas en tu proyecto con tu gestor de paquetes como devDependency ej: `pnpm i -D https://github.com/user/mi-paquete.git#v0.1.1` y ya lo puedes añadir en tu archivo de configuración en el campo import utilizando el prefijo $packages/

Importante: si no marcas agent-paco como peerDependencies es posible que el cli de agent-paco no pueda reconocer tu checker. Esto es porque tu dependencia puede estar utilizando su propia copia de agent-paco por lo que el cli intentará validar la clase y fracasará.

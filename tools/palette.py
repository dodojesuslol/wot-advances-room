# -*- coding: utf-8 -*-
# Farben: stehen nur einmal, oben in style.css ("$name: wert;"). Hier werden sie eingesetzt, von
# build.py, der Vorschau und dem Dev-Modus (Python 2.7 und 3). Grund: Gameface nimmt CSS-Variablen
# nicht in Kurzformen wie "border".
import re

_DEFINITION = re.compile(r'^\$(\w+):\s*([^;\n]+);[^\n]*\n', re.M)


def resolvePalette(css):
    colors = dict(_DEFINITION.findall(css))
    css = _DEFINITION.sub('', css)

    def value(match):
        if match.group(1) not in colors:
            raise ValueError('style.css: unknown color $%s' % match.group(1))
        return colors[match.group(1)]

    return re.sub(r'\$(\w+)', value, css)

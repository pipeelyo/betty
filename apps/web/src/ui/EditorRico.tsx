// TinyMCE alojado aquí mismo, sin CDN ni llave: se usa bajo GPL (`licenseKey="gpl"`).
import 'tinymce/tinymce';
import 'tinymce/models/dom';
import 'tinymce/themes/silver';
import 'tinymce/icons/default';
import 'tinymce/plugins/link';
import 'tinymce/plugins/lists';
import 'tinymce/skins/ui/oxide/skin.js';
import 'tinymce/skins/ui/oxide/content.js';
import 'tinymce/skins/content/default/content.js';
import 'tinymce-i18n/langs8/es.js';
import { Editor } from '@tinymce/tinymce-react';

type Props = { inicial?: string; alCambiar: (html: string) => void; alListo?: (insertar: (texto: string) => void) => void };

export default function EditorRico({ inicial, alCambiar, alListo }: Props) {
  return (
    <Editor
      licenseKey="gpl"
      initialValue={inicial}
      onEditorChange={alCambiar}
      // Inserta donde quedó el cursor.
      onInit={(_, editor) => alListo?.((texto) => editor.insertContent(editor.dom.encode(texto)))}
      init={{
        language: 'es',
        height: 260,
        menubar: false,
        statusbar: false,
        branding: false,
        promotion: false,
        plugins: 'lists link',
        toolbar: 'undo redo | blocks | bold italic underline | bullist numlist | link | removeformat',
        block_formats: 'Párrafo=p; Título=h3; Subtítulo=h4',
      }}
    />
  );
}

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

export default function EditorRico({ inicial, alCambiar }: { inicial?: string; alCambiar: (html: string) => void }) {
  return (
    <Editor
      licenseKey="gpl"
      initialValue={inicial}
      onEditorChange={alCambiar}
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

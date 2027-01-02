import { buildAffiliateLinks } from "@/lib/afiliados";
import { CONTACT_EMAIL } from "@/lib/contact";

function escape(value:string) {
  return value.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");
}

/** Welcome and immediate next steps; never embed an access secret or promise earnings. */
export function renderAffiliateWelcome(name:string, code:string, locality:string):string {
  const {partnerLink,qrLink}=buildAffiliateLinks(code,name,locality);
  return `<div style="font-family:Arial,sans-serif;color:#173c2b;max-width:560px">
    <h2>Bem-vindo ao Portugal365, ${escape(name)}!</h2>
    <p>O teu registo gratuito como afiliado está ativo. O teu código pessoal é <strong>${escape(code)}</strong>.</p>
    <h3>Começa em três passos</h3>
    <ol>
      <li><strong>Conhece o guia.</strong> Explora <a href="https://portugal365.pt/">Portugal365</a> e os planos para <a href="https://portugal365.pt/empresas">empresas</a>.</li>
      <li><strong>Recomenda negócios locais.</strong> Apresenta o QR Grátis e os planos sem comissão sobre reservas diretas. Partilha sempre o teu <a href="${escape(partnerLink)}">link de recomendação pessoal</a> para que a adesão fique associada ao teu código.</li>
      <li><strong>Acompanha as adesões.</strong> Consulta o <a href="https://portugal365.pt/afiliados#aderir">teu painel</a>. As comissões de 10% a 20% dependem das adesões pagas e do patamar atingido; não existe rendimento garantido.</li>
    </ol>
    <p><a href="${escape(qrLink)}" style="display:inline-block;padding:12px 18px;background:#124b35;color:white;border-radius:8px;text-decoration:none">Abrir e imprimir o meu Kit QR</a></p>
    <p>O teu link pessoal: <a href="${escape(partnerLink)}">${escape(partnerLink)}</a></p>
    <p>Se a ligação de acesso expirar, abre <a href="https://portugal365.pt/afiliados#aderir">Afiliados</a>, escolhe «Já tenho acesso» e pede uma nova com o teu email ou código.</p>
    <p>No <a href="https://portugal365.pt/afiliados#aderir">teu Gabinete do Afiliado</a> tens documentação, mapa de contactos, QR, adesões e rendimentos. Para apoio, escreve a <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>.</p>
  </div>`;
}


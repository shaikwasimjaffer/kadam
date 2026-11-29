import React from 'react';
import type { SourceCitation } from '../services/api';
import type { UIStrings } from '../i18n';

interface SourceCardProps {
  source: SourceCitation;
  strings: UIStrings;
}

const LOCALIZED_SOURCE_TITLES: Record<string, { hi: { title: string; dept: string; section?: string }; te: { title: string; dept: string; section?: string } }> = {
  'PASS-004': {
    hi: {
      title: 'नया पासपोर्ट ऑनलाइन आवेदन, भुगतान, अपॉइंटमेंट और नाबालिग नियम',
      dept: 'विदेश मंत्रालय (पासपोर्ट सेवा)',
      section: 'ऑनलाइन आवेदन चरण, अपॉइंटमेंट बुकिंग और नियम',
    },
    te: {
      title: 'కొత్త పాస్‌పోర్ట్ ఆన్‌లైన్ దరఖాస్తు, చెల్లింపు, అపాయింట్‌మెంట్ & మైనర్ నిబంధనలు',
      dept: 'విదేశీ వ్యవహారాల మంత్రిత్వ శాఖ (పాస్‌పోర్ట్ సేవ)',
      section: 'ఆన్‌లైన్ దరఖాస్తు విధానం, అపాయింట్‌మెంట్ బుకింగ్',
    },
  },
  'PASS-001': {
    hi: {
      title: 'पासपोर्ट सेवा आवेदन स्थिति, प्रिंटिंग और स्पीड पोस्ट ट्रैकिंग',
      dept: 'विदेश मंत्रालय (पासपोर्ट सेवा)',
      section: 'आवेदन स्थिति और डिलीवरी ट्रैकिंग',
    },
    te: {
      title: 'పాస్‌పోర్ట్ సేవా దరఖాస్తు స్థితి, ప్రింటింగ్ & స్పీడ్ పోస్ట్ ట్రాకింగ్',
      dept: 'విదేశీ వ్యవహారాల మంత్రిత్వ శాఖ (పాస్‌పోర్ట్ సేవ)',
      section: 'దరఖాస్తు స్థితి & డెలివరీ ట్రాకింగ్',
    },
  },
  'PASS-002': {
    hi: {
      title: 'पासपोर्ट पुलिस सत्यापन लंबित स्थिति एवं प्रतिकूल रिपोर्ट मार्गदर्शन',
      dept: 'विदेश मंत्रालय (पासपोर्ट सेवा)',
      section: 'पुलिस सत्यापन और थाना जांच',
    },
    te: {
      title: 'పాస్‌పోర్ట్ పోలీస్ వెరిఫికేషన్ పెండింగ్ స్థితి & విచారణ మార్గదర్శకాలు',
      dept: 'విదేశీ వ్యవహారాల మంత్రిత్వ శాఖ (పాస్‌పోర్ట్ సేవ)',
      section: 'పోలీస్ వెరిఫికేషన్ ప్రక్రియ',
    },
  },
  'PASS-003': {
    hi: {
      title: 'पासपोर्ट अपॉइंटमेंट रीशेड्यूल, काउंटर ए दस्तावेज सुधार और शिकायत',
      dept: 'विदेश मंत्रालय (पासपोर्ट सेवा)',
      section: 'अपॉइंटमेंट और शिकायत निवारण',
    },
    te: {
      title: 'పాస్‌పోర్ట్ అపాయింట్‌మెంట్ మార్పు, డాక్యుమెంట్ సవరణ & ఫిర్యాదులు',
      dept: 'విదేశీ వ్యవహారాల మంత్రిత్వ శాఖ (పాస్‌పోర్ట్ సేవ)',
      section: 'అపాయింట్‌మెంట్ & సవరణ విధానం',
    },
  },
  'PAN-001': {
    hi: {
      title: 'पैन आवेदन स्थिति ट्रैकिंग (प्रोटीन पावती / यूटीआईआईटीएसएल कूपन नंबर)',
      dept: 'आयकर विभाग भारत सरकार',
      section: 'पैन स्थिति ट्रैकिंग प्रक्रिया',
    },
    te: {
      title: 'పాన్ దరఖాస్తు స్థితి ట్రాకింగ్ (ప్రోటీన్ అక్నాలెడ్జ్‌మెంట్ / UTIITSL కూపన్)',
      dept: 'ఆదాయపు పన్ను శాఖ',
      section: 'పాన్ స్థితి పరిశీలన',
    },
  },
  'PAN-002': {
    hi: {
      title: 'पैन विसंगति पत्र (डिस्क्रिपेंसी) और दस्तावेज आपत्ति समाधान',
      dept: 'आयकर विभाग / प्रोटीन (TIN-PAN)',
      section: 'दस्तावेज मिलान और त्रुटि सुधार',
    },
    te: {
      title: 'పాన్ డిస్క్రిపెన్సీ లెటర్ & అభ్యంతరాల పరిష్కారం',
      dept: 'ఆదాయపు పన్ను శాఖ / ప్రోటీన్',
      section: 'డాక్యుమెంట్ సవరణ విధానం',
    },
  },
  'PAN-003': {
    hi: {
      title: 'पैन सुधार प्रक्रिया (नाम, जन्मतिथि सुधार) और आधिकारिक पोर्टल',
      dept: 'आयकर विभाग भारत सरकार',
      section: 'पैन डेटा सुधार चरण',
    },
    te: {
      title: 'పాన్ డేటా సవరణ ప్రక్రియ (పేరు, పుట్టిన తేదీ మార్పులు) & పోర్టల్స్',
      dept: 'ఆదాయపు పన్ను శాఖ',
      section: 'పాన్ దిద్దుబాటు విధానం',
    },
  },
  'PAN-004': {
    hi: {
      title: 'नया पैन कार्ड आवेदन (फॉर्म 49A) और नाबालिग आवेदक नियम',
      dept: 'आयकर विभाग / प्रोटीन (TIN-PAN)',
      section: 'फॉर्म 49A और प्रतिनिधि निर्धारिती नियम',
    },
    te: {
      title: 'కొత్త పాన్ దరఖాస్తు (ఫారం 49A) & మైనర్ నిబంధనలు',
      dept: 'ఆదాయపు పన్ను శాఖ / ప్రోటీన్',
      section: 'ఫారం 49A దరఖాస్తు మార్గదర్శకాలు',
    },
  },
  'NSP-001': {
    hi: {
      title: 'एनएसपी छात्रवृत्ति सत्यापन चरण, लंबित देरी और स्थिति ट्रैकिंग',
      dept: 'राष्ट्रीय छात्रवृत्ति पोर्टल (MeitY)',
      section: 'संस्थान, डीएनओ, एसएनओ सत्यापन स्तर',
    },
    te: {
      title: 'NSP స్కాలర్‌షిప్ ధృవీకరణ దశలు, పెండింగ్ & స్థితి ట్రాకింగ్',
      dept: 'నేషనల్ స్కాలర్‌షిప్ పోర్టల్ (MeitY)',
      section: 'వెరిఫికేషన్ దశలు & స్థితి',
    },
  },
  'NSP-002': {
    hi: {
      title: 'एनएसपी डिफेक्टिव आवेदन, दस्तावेज पुनः अपलोड और सुधार प्रक्रिया',
      dept: 'राष्ट्रीय छात्रवृत्ति पोर्टल (MeitY)',
      section: 'डिफेक्टिव आवेदन सुधार दिशानिर्देश',
    },
    te: {
      title: 'NSP డిఫెక్టివ్ దరఖాస్తు, డాక్యుమెంట్ రీ-అప్‌లోడ్ & సవరణ విధానం',
      dept: 'నేషనల్ స్కాలర్‌షిప్ పోర్టల్ (MeitY)',
      section: 'లోపాల సవరణ మార్గదర్శకాలు',
    },
  },
  'NSP-003': {
    hi: {
      title: 'एनएसपी अस्वीकृति (रिजेक्शन) कारण, पात्रता दिशानिर्देश और शिकायत निवारण',
      dept: 'राष्ट्रीय छात्रवृत्ति पोर्टल (MeitY)',
      section: 'सीपीग्राम्स और हेल्पडेस्क शिकायत',
    },
    te: {
      title: 'NSP రిజెక్షన్ కారణాలు, అర్హత నిబంధనలు & ఫిర్యాదు మార్గాలు',
      dept: 'నేషనల్ స్కాలర్‌షిప్ పోర్టల్ (MeitY)',
      section: 'ఫిర్యాదుల పరిష్కార విధానం',
    },
  },
};

export const SourceCard: React.FC<SourceCardProps> = ({ source, strings }) => {
  const isHi = strings.languageHi === 'हिन्दी' && strings.listenToResponse === 'उत्तर सुनें';
  const isTe = strings.languageTe === 'తెలుగు' && strings.listenToResponse === 'వినండి';

  const localized = isHi
    ? LOCALIZED_SOURCE_TITLES[source.sourceId]?.hi
    : isTe
    ? LOCALIZED_SOURCE_TITLES[source.sourceId]?.te
    : null;

  const displayTitle = localized?.title || source.title;
  const displayDept = localized?.dept || source.department;
  const displaySection = localized?.section || source.sourceSection;

  return (
    <div className="source-citation-card">
      <div className="source-citation-meta">
        <span className="source-id-tag">{source.sourceId}</span>
        {source.verifiedAt && (
          <span className="source-verified-date">
            {strings.verifiedOn} {source.verifiedAt}
          </span>
        )}
      </div>
      <h5 className="source-citation-title">{displayTitle}</h5>
      <p className="source-citation-dept">{displayDept}</p>
      {displaySection && (
        <p className="source-citation-section">{displaySection}</p>
      )}
      <a
        href={source.officialUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="source-external-link"
      >
        <span>{strings.openOfficialPortal}</span>
      </a>
    </div>
  );
};

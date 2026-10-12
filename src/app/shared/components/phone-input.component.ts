import {
  Component,
  forwardRef,
  input,
  signal,
  computed,
  OnInit,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormsModule,
  NG_VALUE_ACCESSOR,
  ControlValueAccessor,
  NG_VALIDATORS,
  Validator,
  AbstractControl,
  ValidationErrors,
} from '@angular/forms';
import { DropdownModule } from 'primeng/dropdown';
import { InputTextModule } from 'primeng/inputtext';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { TooltipModule } from 'primeng/tooltip';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface PhoneCountry {
  name: string;
  code: string;   // dial code  e.g. "+91"
  iso: string;    // ISO 3166-1 alpha-2 e.g. "IN"
  flag: string;   // emoji flag
  minLen: number;
  maxLen: number;
}

export interface PhoneValue {
  countryCode: string;  // "+91"
  isoCode: string;      // "IN"
  number: string;       // digits only
  e164: string;         // full E.164: "+919876543210"
  display: string;      // human-readable: "+91 9876543210"
}

// ─── Country Registry ─────────────────────────────────────────────────────────

export const PHONE_COUNTRIES: PhoneCountry[] = [
  // ── Popular / high-traffic first ──────────────────────────────────────────
  { name: 'India',                        code: '+91',   iso: 'IN', flag: '🇮🇳', minLen: 10, maxLen: 10 },
  { name: 'United States',                code: '+1',    iso: 'US', flag: '🇺🇸', minLen: 10, maxLen: 10 },
  { name: 'United Kingdom',               code: '+44',   iso: 'GB', flag: '🇬🇧', minLen: 10, maxLen: 10 },
  { name: 'Canada',                       code: '+1',    iso: 'CA', flag: '🇨🇦', minLen: 10, maxLen: 10 },
  { name: 'Australia',                    code: '+61',   iso: 'AU', flag: '🇦🇺', minLen: 9,  maxLen: 9  },
  { name: 'China',                        code: '+86',   iso: 'CN', flag: '🇨🇳', minLen: 11, maxLen: 11 },
  { name: 'Japan',                        code: '+81',   iso: 'JP', flag: '🇯🇵', minLen: 10, maxLen: 10 },
  { name: 'Germany',                      code: '+49',   iso: 'DE', flag: '🇩🇪', minLen: 10, maxLen: 11 },
  { name: 'France',                       code: '+33',   iso: 'FR', flag: '🇫🇷', minLen: 9,  maxLen: 9  },
  { name: 'Brazil',                       code: '+55',   iso: 'BR', flag: '🇧🇷', minLen: 10, maxLen: 11 },
  { name: 'Singapore',                    code: '+65',   iso: 'SG', flag: '🇸🇬', minLen: 8,  maxLen: 8  },
  { name: 'UAE',                          code: '+971',  iso: 'AE', flag: '🇦🇪', minLen: 9,  maxLen: 9  },
  { name: 'Pakistan',                     code: '+92',   iso: 'PK', flag: '🇵🇰', minLen: 10, maxLen: 10 },
  { name: 'Bangladesh',                   code: '+880',  iso: 'BD', flag: '🇧🇩', minLen: 10, maxLen: 10 },
  // ── A ─────────────────────────────────────────────────────────────────────
  { name: 'Afghanistan',                  code: '+93',   iso: 'AF', flag: '🇦🇫', minLen: 9,  maxLen: 9  },
  { name: 'Albania',                      code: '+355',  iso: 'AL', flag: '🇦🇱', minLen: 9,  maxLen: 9  },
  { name: 'Algeria',                      code: '+213',  iso: 'DZ', flag: '🇩🇿', minLen: 9,  maxLen: 9  },
  { name: 'Andorra',                      code: '+376',  iso: 'AD', flag: '🇦🇩', minLen: 6,  maxLen: 9  },
  { name: 'Angola',                       code: '+244',  iso: 'AO', flag: '🇦🇴', minLen: 9,  maxLen: 9  },
  { name: 'Antigua and Barbuda',          code: '+1268', iso: 'AG', flag: '🇦🇬', minLen: 7,  maxLen: 7  },
  { name: 'Argentina',                    code: '+54',   iso: 'AR', flag: '🇦🇷', minLen: 10, maxLen: 10 },
  { name: 'Armenia',                      code: '+374',  iso: 'AM', flag: '🇦🇲', minLen: 8,  maxLen: 8  },
  { name: 'Austria',                      code: '+43',   iso: 'AT', flag: '🇦🇹', minLen: 7,  maxLen: 13 },
  { name: 'Azerbaijan',                   code: '+994',  iso: 'AZ', flag: '🇦🇿', minLen: 9,  maxLen: 9  },
  // ── B ─────────────────────────────────────────────────────────────────────
  { name: 'Bahamas',                      code: '+1242', iso: 'BS', flag: '🇧🇸', minLen: 7,  maxLen: 7  },
  { name: 'Bahrain',                      code: '+973',  iso: 'BH', flag: '🇧🇭', minLen: 8,  maxLen: 8  },
  { name: 'Barbados',                     code: '+1246', iso: 'BB', flag: '🇧🇧', minLen: 7,  maxLen: 7  },
  { name: 'Belarus',                      code: '+375',  iso: 'BY', flag: '🇧🇾', minLen: 9,  maxLen: 9  },
  { name: 'Belgium',                      code: '+32',   iso: 'BE', flag: '🇧🇪', minLen: 8,  maxLen: 9  },
  { name: 'Belize',                       code: '+501',  iso: 'BZ', flag: '🇧🇿', minLen: 7,  maxLen: 7  },
  { name: 'Benin',                        code: '+229',  iso: 'BJ', flag: '🇧🇯', minLen: 8,  maxLen: 8  },
  { name: 'Bhutan',                       code: '+975',  iso: 'BT', flag: '🇧🇹', minLen: 8,  maxLen: 8  },
  { name: 'Bolivia',                      code: '+591',  iso: 'BO', flag: '🇧🇴', minLen: 8,  maxLen: 8  },
  { name: 'Bosnia and Herzegovina',       code: '+387',  iso: 'BA', flag: '🇧🇦', minLen: 8,  maxLen: 8  },
  { name: 'Botswana',                     code: '+267',  iso: 'BW', flag: '🇧🇼', minLen: 7,  maxLen: 8  },
  { name: 'Brunei',                       code: '+673',  iso: 'BN', flag: '🇧🇳', minLen: 7,  maxLen: 7  },
  { name: 'Bulgaria',                     code: '+359',  iso: 'BG', flag: '🇧🇬', minLen: 9,  maxLen: 9  },
  { name: 'Burkina Faso',                 code: '+226',  iso: 'BF', flag: '🇧🇫', minLen: 8,  maxLen: 8  },
  { name: 'Burundi',                      code: '+257',  iso: 'BI', flag: '🇧🇮', minLen: 8,  maxLen: 8  },
  // ── C ─────────────────────────────────────────────────────────────────────
  { name: 'Cambodia',                     code: '+855',  iso: 'KH', flag: '🇰🇭', minLen: 8,  maxLen: 9  },
  { name: 'Cameroon',                     code: '+237',  iso: 'CM', flag: '🇨🇲', minLen: 9,  maxLen: 9  },
  { name: 'Cape Verde',                   code: '+238',  iso: 'CV', flag: '🇨🇻', minLen: 7,  maxLen: 7  },
  { name: 'Central African Republic',     code: '+236',  iso: 'CF', flag: '🇨🇫', minLen: 8,  maxLen: 8  },
  { name: 'Chad',                         code: '+235',  iso: 'TD', flag: '🇹🇩', minLen: 8,  maxLen: 8  },
  { name: 'Chile',                        code: '+56',   iso: 'CL', flag: '🇨🇱', minLen: 9,  maxLen: 9  },
  { name: 'Colombia',                     code: '+57',   iso: 'CO', flag: '🇨🇴', minLen: 10, maxLen: 10 },
  { name: 'Comoros',                      code: '+269',  iso: 'KM', flag: '🇰🇲', minLen: 7,  maxLen: 7  },
  { name: 'Congo (Democratic Republic)',  code: '+243',  iso: 'CD', flag: '🇨🇩', minLen: 9,  maxLen: 9  },
  { name: 'Congo (Republic)',             code: '+242',  iso: 'CG', flag: '🇨🇬', minLen: 9,  maxLen: 9  },
  { name: 'Costa Rica',                   code: '+506',  iso: 'CR', flag: '🇨🇷', minLen: 8,  maxLen: 8  },
  { name: 'Croatia',                      code: '+385',  iso: 'HR', flag: '🇭🇷', minLen: 8,  maxLen: 9  },
  { name: 'Cuba',                         code: '+53',   iso: 'CU', flag: '🇨🇺', minLen: 8,  maxLen: 8  },
  { name: 'Cyprus',                       code: '+357',  iso: 'CY', flag: '🇨🇾', minLen: 8,  maxLen: 8  },
  { name: 'Czech Republic',               code: '+420',  iso: 'CZ', flag: '🇨🇿', minLen: 9,  maxLen: 9  },
  // ── D ─────────────────────────────────────────────────────────────────────
  { name: 'Denmark',                      code: '+45',   iso: 'DK', flag: '🇩🇰', minLen: 8,  maxLen: 8  },
  { name: 'Djibouti',                     code: '+253',  iso: 'DJ', flag: '🇩🇯', minLen: 8,  maxLen: 8  },
  { name: 'Dominica',                     code: '+1767', iso: 'DM', flag: '🇩🇲', minLen: 7,  maxLen: 7  },
  { name: 'Dominican Republic',           code: '+1809', iso: 'DO', flag: '🇩🇴', minLen: 7,  maxLen: 7  },
  // ── E ─────────────────────────────────────────────────────────────────────
  { name: 'Ecuador',                      code: '+593',  iso: 'EC', flag: '🇪🇨', minLen: 9,  maxLen: 9  },
  { name: 'Egypt',                        code: '+20',   iso: 'EG', flag: '🇪🇬', minLen: 10, maxLen: 10 },
  { name: 'El Salvador',                  code: '+503',  iso: 'SV', flag: '🇸🇻', minLen: 8,  maxLen: 8  },
  { name: 'Equatorial Guinea',            code: '+240',  iso: 'GQ', flag: '🇬🇶', minLen: 9,  maxLen: 9  },
  { name: 'Eritrea',                      code: '+291',  iso: 'ER', flag: '🇪🇷', minLen: 7,  maxLen: 7  },
  { name: 'Estonia',                      code: '+372',  iso: 'EE', flag: '🇪🇪', minLen: 7,  maxLen: 8  },
  { name: 'Eswatini',                     code: '+268',  iso: 'SZ', flag: '🇸🇿', minLen: 8,  maxLen: 8  },
  { name: 'Ethiopia',                     code: '+251',  iso: 'ET', flag: '🇪🇹', minLen: 9,  maxLen: 9  },
  // ── F ─────────────────────────────────────────────────────────────────────
  { name: 'Fiji',                         code: '+679',  iso: 'FJ', flag: '🇫🇯', minLen: 7,  maxLen: 7  },
  { name: 'Finland',                      code: '+358',  iso: 'FI', flag: '🇫🇮', minLen: 9,  maxLen: 10 },
  // ── G ─────────────────────────────────────────────────────────────────────
  { name: 'Gabon',                        code: '+241',  iso: 'GA', flag: '🇬🇦', minLen: 7,  maxLen: 8  },
  { name: 'Gambia',                       code: '+220',  iso: 'GM', flag: '🇬🇲', minLen: 7,  maxLen: 7  },
  { name: 'Georgia',                      code: '+995',  iso: 'GE', flag: '🇬🇪', minLen: 9,  maxLen: 9  },
  { name: 'Ghana',                        code: '+233',  iso: 'GH', flag: '🇬🇭', minLen: 9,  maxLen: 9  },
  { name: 'Greece',                       code: '+30',   iso: 'GR', flag: '🇬🇷', minLen: 10, maxLen: 10 },
  { name: 'Grenada',                      code: '+1473', iso: 'GD', flag: '🇬🇩', minLen: 7,  maxLen: 7  },
  { name: 'Guatemala',                    code: '+502',  iso: 'GT', flag: '🇬🇹', minLen: 8,  maxLen: 8  },
  { name: 'Guinea',                       code: '+224',  iso: 'GN', flag: '🇬🇳', minLen: 9,  maxLen: 9  },
  { name: 'Guinea-Bissau',                code: '+245',  iso: 'GW', flag: '🇬🇼', minLen: 7,  maxLen: 7  },
  { name: 'Guyana',                       code: '+592',  iso: 'GY', flag: '🇬🇾', minLen: 7,  maxLen: 7  },
  // ── H ─────────────────────────────────────────────────────────────────────
  { name: 'Haiti',                        code: '+509',  iso: 'HT', flag: '🇭🇹', minLen: 8,  maxLen: 8  },
  { name: 'Honduras',                     code: '+504',  iso: 'HN', flag: '🇭🇳', minLen: 8,  maxLen: 8  },
  { name: 'Hungary',                      code: '+36',   iso: 'HU', flag: '🇭🇺', minLen: 9,  maxLen: 9  },
  // ── I ─────────────────────────────────────────────────────────────────────
  { name: 'Iceland',                      code: '+354',  iso: 'IS', flag: '🇮🇸', minLen: 7,  maxLen: 9  },
  { name: 'Indonesia',                    code: '+62',   iso: 'ID', flag: '🇮🇩', minLen: 9,  maxLen: 12 },
  { name: 'Iran',                         code: '+98',   iso: 'IR', flag: '🇮🇷', minLen: 10, maxLen: 10 },
  { name: 'Iraq',                         code: '+964',  iso: 'IQ', flag: '🇮🇶', minLen: 10, maxLen: 10 },
  { name: 'Ireland',                      code: '+353',  iso: 'IE', flag: '🇮🇪', minLen: 9,  maxLen: 9  },
  { name: 'Israel',                       code: '+972',  iso: 'IL', flag: '🇮🇱', minLen: 9,  maxLen: 9  },
  { name: 'Italy',                        code: '+39',   iso: 'IT', flag: '🇮🇹', minLen: 9,  maxLen: 11 },
  { name: 'Ivory Coast',                  code: '+225',  iso: 'CI', flag: '🇨🇮', minLen: 8,  maxLen: 10 },
  // ── J ─────────────────────────────────────────────────────────────────────
  { name: 'Jamaica',                      code: '+1876', iso: 'JM', flag: '🇯🇲', minLen: 7,  maxLen: 7  },
  { name: 'Jordan',                       code: '+962',  iso: 'JO', flag: '🇯🇴', minLen: 9,  maxLen: 9  },
  // ── K ─────────────────────────────────────────────────────────────────────
  { name: 'Kazakhstan',                   code: '+7',    iso: 'KZ', flag: '🇰🇿', minLen: 10, maxLen: 10 },
  { name: 'Kenya',                        code: '+254',  iso: 'KE', flag: '🇰🇪', minLen: 9,  maxLen: 9  },
  { name: 'Kiribati',                     code: '+686',  iso: 'KI', flag: '🇰🇮', minLen: 5,  maxLen: 8  },
  { name: 'Kuwait',                       code: '+965',  iso: 'KW', flag: '🇰🇼', minLen: 8,  maxLen: 8  },
  { name: 'Kyrgyzstan',                   code: '+996',  iso: 'KG', flag: '🇰🇬', minLen: 9,  maxLen: 9  },
  // ── L ─────────────────────────────────────────────────────────────────────
  { name: 'Laos',                         code: '+856',  iso: 'LA', flag: '🇱🇦', minLen: 9,  maxLen: 10 },
  { name: 'Latvia',                       code: '+371',  iso: 'LV', flag: '🇱🇻', minLen: 8,  maxLen: 8  },
  { name: 'Lebanon',                      code: '+961',  iso: 'LB', flag: '🇱🇧', minLen: 7,  maxLen: 8  },
  { name: 'Lesotho',                      code: '+266',  iso: 'LS', flag: '🇱🇸', minLen: 8,  maxLen: 8  },
  { name: 'Liberia',                      code: '+231',  iso: 'LR', flag: '🇱🇷', minLen: 8,  maxLen: 8  },
  { name: 'Libya',                        code: '+218',  iso: 'LY', flag: '🇱🇾', minLen: 9,  maxLen: 9  },
  { name: 'Liechtenstein',                code: '+423',  iso: 'LI', flag: '🇱🇮', minLen: 7,  maxLen: 9  },
  { name: 'Lithuania',                    code: '+370',  iso: 'LT', flag: '🇱🇹', minLen: 8,  maxLen: 8  },
  { name: 'Luxembourg',                   code: '+352',  iso: 'LU', flag: '🇱🇺', minLen: 9,  maxLen: 9  },
  // ── M ─────────────────────────────────────────────────────────────────────
  { name: 'Madagascar',                   code: '+261',  iso: 'MG', flag: '🇲🇬', minLen: 9,  maxLen: 9  },
  { name: 'Malawi',                       code: '+265',  iso: 'MW', flag: '🇲🇼', minLen: 9,  maxLen: 9  },
  { name: 'Malaysia',                     code: '+60',   iso: 'MY', flag: '🇲🇾', minLen: 9,  maxLen: 10 },
  { name: 'Maldives',                     code: '+960',  iso: 'MV', flag: '🇲🇻', minLen: 7,  maxLen: 7  },
  { name: 'Mali',                         code: '+223',  iso: 'ML', flag: '🇲🇱', minLen: 8,  maxLen: 8  },
  { name: 'Malta',                        code: '+356',  iso: 'MT', flag: '🇲🇹', minLen: 8,  maxLen: 8  },
  { name: 'Marshall Islands',             code: '+692',  iso: 'MH', flag: '🇲🇭', minLen: 7,  maxLen: 7  },
  { name: 'Mauritania',                   code: '+222',  iso: 'MR', flag: '🇲🇷', minLen: 8,  maxLen: 8  },
  { name: 'Mauritius',                    code: '+230',  iso: 'MU', flag: '🇲🇺', minLen: 8,  maxLen: 8  },
  { name: 'Mexico',                       code: '+52',   iso: 'MX', flag: '🇲🇽', minLen: 10, maxLen: 10 },
  { name: 'Micronesia',                   code: '+691',  iso: 'FM', flag: '🇫🇲', minLen: 7,  maxLen: 7  },
  { name: 'Moldova',                      code: '+373',  iso: 'MD', flag: '🇲🇩', minLen: 8,  maxLen: 8  },
  { name: 'Monaco',                       code: '+377',  iso: 'MC', flag: '🇲🇨', minLen: 8,  maxLen: 9  },
  { name: 'Mongolia',                     code: '+976',  iso: 'MN', flag: '🇲🇳', minLen: 8,  maxLen: 8  },
  { name: 'Montenegro',                   code: '+382',  iso: 'ME', flag: '🇲🇪', minLen: 8,  maxLen: 8  },
  { name: 'Morocco',                      code: '+212',  iso: 'MA', flag: '🇲🇦', minLen: 9,  maxLen: 9  },
  { name: 'Mozambique',                   code: '+258',  iso: 'MZ', flag: '🇲🇿', minLen: 9,  maxLen: 9  },
  { name: 'Myanmar',                      code: '+95',   iso: 'MM', flag: '🇲🇲', minLen: 8,  maxLen: 10 },
  // ── N ─────────────────────────────────────────────────────────────────────
  { name: 'Namibia',                      code: '+264',  iso: 'NA', flag: '🇳🇦', minLen: 9,  maxLen: 9  },
  { name: 'Nauru',                        code: '+674',  iso: 'NR', flag: '🇳🇷', minLen: 7,  maxLen: 7  },
  { name: 'Nepal',                        code: '+977',  iso: 'NP', flag: '🇳🇵', minLen: 10, maxLen: 10 },
  { name: 'Netherlands',                  code: '+31',   iso: 'NL', flag: '🇳🇱', minLen: 9,  maxLen: 9  },
  { name: 'New Zealand',                  code: '+64',   iso: 'NZ', flag: '🇳🇿', minLen: 8,  maxLen: 9  },
  { name: 'Nicaragua',                    code: '+505',  iso: 'NI', flag: '🇳🇮', minLen: 8,  maxLen: 8  },
  { name: 'Niger',                        code: '+227',  iso: 'NE', flag: '🇳🇪', minLen: 8,  maxLen: 8  },
  { name: 'Nigeria',                      code: '+234',  iso: 'NG', flag: '🇳🇬', minLen: 10, maxLen: 10 },
  { name: 'North Korea',                  code: '+850',  iso: 'KP', flag: '🇰🇵', minLen: 8,  maxLen: 10 },
  { name: 'North Macedonia',              code: '+389',  iso: 'MK', flag: '🇲🇰', minLen: 8,  maxLen: 8  },
  { name: 'Norway',                       code: '+47',   iso: 'NO', flag: '🇳🇴', minLen: 8,  maxLen: 8  },
  // ── O ─────────────────────────────────────────────────────────────────────
  { name: 'Oman',                         code: '+968',  iso: 'OM', flag: '🇴🇲', minLen: 8,  maxLen: 8  },
  // ── P ─────────────────────────────────────────────────────────────────────
  { name: 'Palau',                        code: '+680',  iso: 'PW', flag: '🇵🇼', minLen: 7,  maxLen: 7  },
  { name: 'Palestine',                    code: '+970',  iso: 'PS', flag: '🇵🇸', minLen: 9,  maxLen: 9  },
  { name: 'Panama',                       code: '+507',  iso: 'PA', flag: '🇵🇦', minLen: 8,  maxLen: 8  },
  { name: 'Papua New Guinea',             code: '+675',  iso: 'PG', flag: '🇵🇬', minLen: 8,  maxLen: 8  },
  { name: 'Paraguay',                     code: '+595',  iso: 'PY', flag: '🇵🇾', minLen: 9,  maxLen: 9  },
  { name: 'Peru',                         code: '+51',   iso: 'PE', flag: '🇵🇪', minLen: 9,  maxLen: 9  },
  { name: 'Philippines',                  code: '+63',   iso: 'PH', flag: '🇵🇭', minLen: 10, maxLen: 10 },
  { name: 'Poland',                       code: '+48',   iso: 'PL', flag: '🇵🇱', minLen: 9,  maxLen: 9  },
  { name: 'Portugal',                     code: '+351',  iso: 'PT', flag: '🇵🇹', minLen: 9,  maxLen: 9  },
  // ── Q ─────────────────────────────────────────────────────────────────────
  { name: 'Qatar',                        code: '+974',  iso: 'QA', flag: '🇶🇦', minLen: 8,  maxLen: 8  },
  // ── R ─────────────────────────────────────────────────────────────────────
  { name: 'Romania',                      code: '+40',   iso: 'RO', flag: '🇷🇴', minLen: 9,  maxLen: 9  },
  { name: 'Russia',                       code: '+7',    iso: 'RU', flag: '🇷🇺', minLen: 10, maxLen: 10 },
  { name: 'Rwanda',                       code: '+250',  iso: 'RW', flag: '🇷🇼', minLen: 9,  maxLen: 9  },
  // ── S ─────────────────────────────────────────────────────────────────────
  { name: 'Saint Kitts and Nevis',        code: '+1869', iso: 'KN', flag: '🇰🇳', minLen: 7,  maxLen: 7  },
  { name: 'Saint Lucia',                  code: '+1758', iso: 'LC', flag: '🇱🇨', minLen: 7,  maxLen: 7  },
  { name: 'Saint Vincent and Grenadines', code: '+1784', iso: 'VC', flag: '🇻🇨', minLen: 7,  maxLen: 7  },
  { name: 'Samoa',                        code: '+685',  iso: 'WS', flag: '🇼🇸', minLen: 5,  maxLen: 7  },
  { name: 'San Marino',                   code: '+378',  iso: 'SM', flag: '🇸🇲', minLen: 6,  maxLen: 10 },
  { name: 'São Tomé and Príncipe',        code: '+239',  iso: 'ST', flag: '🇸🇹', minLen: 7,  maxLen: 7  },
  { name: 'Saudi Arabia',                 code: '+966',  iso: 'SA', flag: '🇸🇦', minLen: 9,  maxLen: 9  },
  { name: 'Senegal',                      code: '+221',  iso: 'SN', flag: '🇸🇳', minLen: 9,  maxLen: 9  },
  { name: 'Serbia',                       code: '+381',  iso: 'RS', flag: '🇷🇸', minLen: 8,  maxLen: 9  },
  { name: 'Seychelles',                   code: '+248',  iso: 'SC', flag: '🇸🇨', minLen: 7,  maxLen: 7  },
  { name: 'Sierra Leone',                 code: '+232',  iso: 'SL', flag: '🇸🇱', minLen: 8,  maxLen: 8  },
  { name: 'Slovakia',                     code: '+421',  iso: 'SK', flag: '🇸🇰', minLen: 9,  maxLen: 9  },
  { name: 'Slovenia',                     code: '+386',  iso: 'SI', flag: '🇸🇮', minLen: 8,  maxLen: 8  },
  { name: 'Solomon Islands',              code: '+677',  iso: 'SB', flag: '🇸🇧', minLen: 7,  maxLen: 7  },
  { name: 'Somalia',                      code: '+252',  iso: 'SO', flag: '🇸🇴', minLen: 8,  maxLen: 9  },
  { name: 'South Africa',                 code: '+27',   iso: 'ZA', flag: '🇿🇦', minLen: 9,  maxLen: 9  },
  { name: 'South Korea',                  code: '+82',   iso: 'KR', flag: '🇰🇷', minLen: 9,  maxLen: 10 },
  { name: 'South Sudan',                  code: '+211',  iso: 'SS', flag: '🇸🇸', minLen: 9,  maxLen: 9  },
  { name: 'Spain',                        code: '+34',   iso: 'ES', flag: '🇪🇸', minLen: 9,  maxLen: 9  },
  { name: 'Sri Lanka',                    code: '+94',   iso: 'LK', flag: '🇱🇰', minLen: 9,  maxLen: 9  },
  { name: 'Sudan',                        code: '+249',  iso: 'SD', flag: '🇸🇩', minLen: 9,  maxLen: 9  },
  { name: 'Suriname',                     code: '+597',  iso: 'SR', flag: '🇸🇷', minLen: 7,  maxLen: 7  },
  { name: 'Sweden',                       code: '+46',   iso: 'SE', flag: '🇸🇪', minLen: 7,  maxLen: 9  },
  { name: 'Switzerland',                  code: '+41',   iso: 'CH', flag: '🇨🇭', minLen: 9,  maxLen: 9  },
  { name: 'Syria',                        code: '+963',  iso: 'SY', flag: '🇸🇾', minLen: 9,  maxLen: 9  },
  // ── T ─────────────────────────────────────────────────────────────────────
  { name: 'Taiwan',                       code: '+886',  iso: 'TW', flag: '🇹🇼', minLen: 9,  maxLen: 9  },
  { name: 'Tajikistan',                   code: '+992',  iso: 'TJ', flag: '🇹🇯', minLen: 9,  maxLen: 9  },
  { name: 'Tanzania',                     code: '+255',  iso: 'TZ', flag: '🇹🇿', minLen: 9,  maxLen: 9  },
  { name: 'Thailand',                     code: '+66',   iso: 'TH', flag: '🇹🇭', minLen: 9,  maxLen: 9  },
  { name: 'Timor-Leste',                  code: '+670',  iso: 'TL', flag: '🇹🇱', minLen: 8,  maxLen: 8  },
  { name: 'Togo',                         code: '+228',  iso: 'TG', flag: '🇹🇬', minLen: 8,  maxLen: 8  },
  { name: 'Tonga',                        code: '+676',  iso: 'TO', flag: '🇹🇴', minLen: 5,  maxLen: 7  },
  { name: 'Trinidad and Tobago',          code: '+1868', iso: 'TT', flag: '🇹🇹', minLen: 7,  maxLen: 7  },
  { name: 'Tunisia',                      code: '+216',  iso: 'TN', flag: '🇹🇳', minLen: 8,  maxLen: 8  },
  { name: 'Turkey',                       code: '+90',   iso: 'TR', flag: '🇹🇷', minLen: 10, maxLen: 10 },
  { name: 'Turkmenistan',                 code: '+993',  iso: 'TM', flag: '🇹🇲', minLen: 8,  maxLen: 8  },
  { name: 'Tuvalu',                       code: '+688',  iso: 'TV', flag: '🇹🇻', minLen: 5,  maxLen: 7  },
  // ── U ─────────────────────────────────────────────────────────────────────
  { name: 'Uganda',                       code: '+256',  iso: 'UG', flag: '🇺🇬', minLen: 9,  maxLen: 9  },
  { name: 'Ukraine',                      code: '+380',  iso: 'UA', flag: '🇺🇦', minLen: 9,  maxLen: 9  },
  { name: 'Uruguay',                      code: '+598',  iso: 'UY', flag: '🇺🇾', minLen: 9,  maxLen: 9  },
  { name: 'Uzbekistan',                   code: '+998',  iso: 'UZ', flag: '🇺🇿', minLen: 9,  maxLen: 9  },
  // ── V ─────────────────────────────────────────────────────────────────────
  { name: 'Vanuatu',                      code: '+678',  iso: 'VU', flag: '🇻🇺', minLen: 7,  maxLen: 7  },
  { name: 'Vatican City',                 code: '+379',  iso: 'VA', flag: '🇻🇦', minLen: 10, maxLen: 10 },
  { name: 'Venezuela',                    code: '+58',   iso: 'VE', flag: '🇻🇪', minLen: 10, maxLen: 10 },
  { name: 'Vietnam',                      code: '+84',   iso: 'VN', flag: '🇻🇳', minLen: 9,  maxLen: 10 },
  // ── Y ─────────────────────────────────────────────────────────────────────
  { name: 'Yemen',                        code: '+967',  iso: 'YE', flag: '🇾🇪', minLen: 9,  maxLen: 9  },
  // ── Z ─────────────────────────────────────────────────────────────────────
  { name: 'Zambia',                       code: '+260',  iso: 'ZM', flag: '🇿🇲', minLen: 9,  maxLen: 9  },
  { name: 'Zimbabwe',                     code: '+263',  iso: 'ZW', flag: '🇿🇼', minLen: 9,  maxLen: 9  },
];

// ─── Component ────────────────────────────────────────────────────────────────

@Component({
  selector: 'app-phone-input',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DropdownModule,
    InputTextModule,
    InputGroupModule,
    InputGroupAddonModule,
    TooltipModule,
  ],
  template: `
    <div
      class="phone-input-container"
      [class.p-invalid]="showError()"
      [class.phone-disabled]="disabled"
    >
      <p-inputGroup class="phone-input-group">

        <!-- ── Country Selector ── -->
        <p-inputGroupAddon class="country-addon">
          <p-dropdown
            [options]="availableCountries()"
            [(ngModel)]="selectedCountry"
            (onChange)="onCountryChange($event.value)"
            [filter]="true"
            filterBy="name,code,iso"
            filterPlaceholder="Search country..."
            [disabled]="disabled"
            appendTo="body"
            [pTooltip]="selectedCountry.name"
            tooltipPosition="top"
          >
            <ng-template let-c pTemplate="selectedItem">
              <span class="country-selected">
                <span class="flag">{{ c?.flag }}</span>
                <span class="dial-code">{{ c?.code }}</span>
              </span>
            </ng-template>

            <ng-template let-c pTemplate="item">
              <span class="country-item">
                <span class="flag">{{ c.flag }}</span>
                <span class="country-name">{{ c.name }}</span>
                <span class="dial-code muted">{{ c.code }}</span>
              </span>
            </ng-template>
          </p-dropdown>
        </p-inputGroupAddon>

        <!-- ── Phone Number Input ── -->
        <input
          pInputText
          type="tel"
          class="phone-number-input"
          [class.p-invalid]="showError()"
          [disabled]="disabled"
          [value]="phoneNumber()"
          [placeholder]="placeholder()"
          [attr.maxlength]="selectedCountry.maxLen"
          (keydown)="onKeyDown($event)"
          (input)="onNumberInput($any($event.target).value)"
          (paste)="onPaste($event)"
          (blur)="onBlur()"
          (focus)="onFocus()"
          autocomplete="tel-national"
          inputmode="numeric"
        />

      </p-inputGroup>

      <!-- ── View-only display ── -->
      @if (viewOnly() && phoneNumber()) {
        <div class="phone-view-value">
          {{ selectedCountry.flag }} {{ selectedCountry.code }} {{ phoneNumber() }}
        </div>
      }

      <!-- ── Hint / Error ── -->
      @if (showError() && errorMessage()) {
        <small class="p-error phone-error">
          <i class="pi pi-exclamation-circle"></i>
          {{ errorMessage() }}
        </small>
      } @else if (hint() && !showError()) {
        <small class="phone-hint">{{ hint() }}</small>
      }
    </div>
  `,
  styles: [`
    /* ── Container ────────────────────────────────────────────────────────── */
    .phone-input-container {
      display: flex;
      flex-direction: column;
      gap: 4px;
      width: 100%;
    }

    /* ── InputGroup: single rounded outline matching PrimeNG/Ultima ───────── */
    :host ::ng-deep .phone-input-group.p-inputgroup {
      border: 1px solid var(--p-inputtext-border-color, var(--surface-border));
      border-radius: var(--p-inputtext-border-radius, var(--border-radius));
      overflow: hidden;
      transition: border-color 0.2s, box-shadow 0.2s;
      background: var(--p-inputtext-background, var(--surface-0));
    }

    /* Focus ring on the group — matched to Ultima's global focus style */
    :host ::ng-deep .phone-input-group.p-inputgroup:focus-within {
      border-color: var(--p-inputtext-focus-border-color, var(--primary-color));
      box-shadow: var(
        --p-focus-ring-shadow,
        0 0 0 var(--p-focus-ring-width, 2px) var(--p-focus-ring-color, var(--primary-color))
      );
    }

    /* Invalid state */
    .phone-input-container.p-invalid :host ::ng-deep .phone-input-group.p-inputgroup {
      border-color: var(--p-inputtext-invalid-border-color, var(--red-500));
    }

    .phone-input-container.p-invalid :host ::ng-deep .phone-input-group.p-inputgroup:focus-within {
      box-shadow: 0 0 0 var(--p-focus-ring-width, 2px)
        color-mix(in srgb, var(--red-500) 20%, transparent);
    }

    /* ── Country Addon ─────────────────────────────────────────────────────── */
    /* No outer border (the group handles it); only a right separator */
    :host ::ng-deep .country-addon.p-inputgroup-addon {
      background: var(--surface-50, var(--surface-100));
      border: none !important;
      border-right: 1px solid var(--p-inputtext-border-color, var(--surface-border)) !important;
      padding: 0 !important;
      transition: border-color 0.2s;
    }

    /* Separator follows the focus border colour */
    :host ::ng-deep .phone-input-group.p-inputgroup:focus-within
      .country-addon.p-inputgroup-addon {
      border-right-color: var(--p-inputtext-focus-border-color, var(--primary-color)) !important;
    }

    /* Invalid: separator turns red */
    .phone-input-container.p-invalid :host ::ng-deep .country-addon.p-inputgroup-addon {
      border-right-color: var(--p-inputtext-invalid-border-color, var(--red-500)) !important;
    }

    /* ── Dropdown inside addon: borderless ─────────────────────────────────── */
    :host ::ng-deep .country-addon .p-dropdown {
      border: none !important;
      box-shadow: none !important;
      background: transparent !important;
      border-radius: 0 !important;
    }

    :host ::ng-deep .country-addon .p-dropdown:focus,
    :host ::ng-deep .country-addon .p-dropdown.p-focus {
      box-shadow: none !important;
      border: none !important;
    }

    :host ::ng-deep .country-addon .p-dropdown-trigger {
      width: 1.8rem;
    }

    :host ::ng-deep .country-addon .p-inputtext {
      background: transparent !important;
      border: none !important;
      padding: 0.5rem 0 0.5rem 0.75rem;
    }

    /* ── Phone number input: borderless, fills remaining space ─────────────── */
    .phone-number-input {
      flex: 1;
      border: none !important;
      border-radius: 0 !important;
      box-shadow: none !important;
      background: transparent !important;
    }

    .phone-number-input:focus,
    .phone-number-input:enabled:focus {
      box-shadow: none !important;
      border: none !important;
      outline: none !important;
    }

    /* ── Country option layout ─────────────────────────────────────────────── */
    .country-selected {
      display: flex;
      align-items: center;
      gap: 6px;
      white-space: nowrap;
    }

    .country-item {
      display: flex;
      align-items: center;
      gap: 8px;
      width: 100%;
    }

    .flag        { font-size: 1.15rem; line-height: 1; }

    .dial-code {
      font-size: 0.875rem;
      font-weight: 600;
      color: var(--text-color);
    }

    .country-name {
      flex: 1;
      font-size: 0.875rem;
      color: var(--text-color);
    }

    .muted {
      color: var(--text-color-secondary) !important;
      font-weight: 400 !important;
    }

    /* ── Disabled state ────────────────────────────────────────────────────── */
    .phone-disabled {
      opacity: var(--p-disabled-opacity, 0.6);
      pointer-events: none;
    }

    /* ── View-only ─────────────────────────────────────────────────────────── */
    .phone-view-value {
      font-size: 0.9rem;
      color: var(--text-color);
      padding: 0.25rem 0;
    }

    /* ── Hint / Error ──────────────────────────────────────────────────────── */
    .phone-error,
    .phone-hint {
      display: flex;
      align-items: center;
      gap: 4px;
      font-size: 0.75rem;
      margin-top: 2px;
    }

    .phone-hint  { color: var(--text-color-secondary); }
    .phone-error { color: var(--p-message-error-color, var(--red-500)); }
  `],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => PhoneInputComponent),
      multi: true,
    },
    {
      provide: NG_VALIDATORS,
      useExisting: forwardRef(() => PhoneInputComponent),
      multi: true,
    },
  ],
})
export class PhoneInputComponent implements ControlValueAccessor, Validator, OnInit {

  // ── Signal inputs ─────────────────────────────────────────────────────────

  /** Filter by ISO codes, e.g. ['IN','US','GB']. Empty = all countries. */
  allowedCountries = input<string[]>([]);

  /** ISO code to pre-select, e.g. 'IN' */
  defaultCountry = input<string>('IN');

  /** Hint text shown beneath the field */
  hint = input<string>('');

  /** Force error visibility before user interaction (use for form-submitted state) */
  showValidationOnInit = input<boolean>(false);

  /** Mirror the parent dynamic-form's viewOnly flag */
  viewOnly = input<boolean>(false);

  // ── Internal state ────────────────────────────────────────────────────────

  availableCountries = signal<PhoneCountry[]>(PHONE_COUNTRIES);
  phoneNumber        = signal<string>('');
  isTouched          = signal<boolean>(false);

  selectedCountry!: PhoneCountry;
  disabled = false;

  // ── Computed ──────────────────────────────────────────────────────────────

  placeholder = computed(() => {
    const c = this.selectedCountry;
    return `${c.minLen}${c.minLen !== c.maxLen ? '–' + c.maxLen : ''} digits`;
  });

  showError = computed(() =>
    (this.isTouched() || this.showValidationOnInit()) && !this._isValid()
  );

  errorMessage = computed(() => {
    const num = this.phoneNumber();
    const c   = this.selectedCountry;
    if (!num)                  return 'Phone number is required.';
    if (num.length < c.minLen) return `Must be at least ${c.minLen} digits.`;
    if (num.length > c.maxLen) return `Must be at most ${c.maxLen} digits.`;
    return '';
  });

  // ── CVA ───────────────────────────────────────────────────────────────────

  private _onChange: (v: PhoneValue) => void = () => {};
  private _onTouched: () => void = () => {};

  ngOnInit(): void {
    const allowed = this.allowedCountries();
    if (allowed.length) {
      this.availableCountries.set(PHONE_COUNTRIES.filter(c => allowed.includes(c.iso)));
    }
    const iso = this.defaultCountry();
    this.selectedCountry =
      this.availableCountries().find(c => c.iso === iso) ??
      this.availableCountries()[0];
  }

  writeValue(val: Partial<PhoneValue> | string | null): void {
    if (!val) return;

    if (typeof val === 'string') {
      const match = PHONE_COUNTRIES
        .slice()
        .sort((a, b) => b.code.length - a.code.length)
        .find(c => val.startsWith(c.code));
      if (match) {
        this.selectedCountry = match;
        this.phoneNumber.set(val.slice(match.code.length));
      } else {
        this.phoneNumber.set(val.replace(/\D/g, ''));
      }
      return;
    }

    if (val.number !== undefined) this.phoneNumber.set(val.number);

    if (val.isoCode) {
      const found = this.availableCountries().find(c => c.iso === val.isoCode);
      if (found) this.selectedCountry = found;
    } else if (val.countryCode) {
      const found = this.availableCountries().find(c => c.code === val.countryCode);
      if (found) this.selectedCountry = found;
    }
  }

  registerOnChange(fn: (v: PhoneValue) => void): void { this._onChange = fn; }
  registerOnTouched(fn: () => void): void             { this._onTouched = fn; }
  setDisabledState(isDisabled: boolean): void         { this.disabled = isDisabled; }

  // ── Validator ─────────────────────────────────────────────────────────────

  validate(_: AbstractControl): ValidationErrors | null {
    return this._isValid() ? null : { phoneInvalid: { message: this.errorMessage() } };
  }

  // ── Events ────────────────────────────────────────────────────────────────

  onCountryChange(country: PhoneCountry): void {
    this.selectedCountry = country;
    const clamped = this.phoneNumber().slice(0, country.maxLen);
    this.phoneNumber.set(clamped);
    this._emit();
  }

  /**
   * Block any key that is not a digit, unless it is a control key
   * (Backspace, Delete, Tab, Arrow keys, Home, End, Ctrl/Cmd combos).
   */
  onKeyDown(event: KeyboardEvent): void {
    const allowedKeys = [
      'Backspace', 'Delete', 'Tab', 'Escape', 'Enter',
      'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
      'Home', 'End',
    ];

    // Allow control combos: Ctrl+A, Ctrl+C, Ctrl+V, Ctrl+X, Ctrl+Z
    if (event.ctrlKey || event.metaKey) return;

    // Allow explicitly permitted control keys
    if (allowedKeys.includes(event.key)) return;

    // Block anything that is not a single digit character
    if (!/^\d$/.test(event.key)) {
      event.preventDefault();
    }
  }

  /**
   * Strip non-digits from pasted content and respect maxLen.
   */
  onPaste(event: ClipboardEvent): void {
    event.preventDefault();
    const pasted = event.clipboardData?.getData('text') ?? '';
    const digitsOnly = pasted.replace(/\D/g, '');
    const current    = this.phoneNumber();
    const combined   = (current + digitsOnly).slice(0, this.selectedCountry.maxLen);
    this.phoneNumber.set(combined);
    this._emit();
  }

  onNumberInput(raw: string): void {
    // Fallback strip — should rarely fire given onKeyDown guard, but handles
    // mobile virtual keyboards and autofill edge-cases.
    const digits = raw.replace(/\D/g, '').slice(0, this.selectedCountry.maxLen);
    this.phoneNumber.set(digits);
    this._emit();
  }

  onBlur(): void {
    this.isTouched.set(true);
    this._onTouched();
  }

  onFocus(): void {}

  // ── Private helpers ───────────────────────────────────────────────────────

  private _isValid(): boolean {
    const len = this.phoneNumber().length;
    return len >= this.selectedCountry.minLen && len <= this.selectedCountry.maxLen;
  }

  private _buildValue(): PhoneValue {
    const c   = this.selectedCountry;
    const num = this.phoneNumber();
    return {
      countryCode: c.code,
      isoCode:     c.iso,
      number:      num,
      e164:        `${c.code}${num}`,
      display:     `${c.code} ${num}`,
    };
  }

  private _emit(): void {
    this._onChange(this._buildValue());
  }
}
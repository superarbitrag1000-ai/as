--
-- PostgreSQL database dump
--

-- Dumped from database version 16.9
-- Dumped by pg_dump version 16.9

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: appointments; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.appointments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    client_name character varying(255) NOT NULL,
    client_phone character varying(20) NOT NULL,
    client_email character varying(255),
    appointment_date timestamp without time zone NOT NULL,
    service_id uuid,
    doctor_id uuid NOT NULL,
    clinic_id uuid NOT NULL,
    status character varying(50) DEFAULT 'pending'::character varying,
    notes text,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);


ALTER TABLE public.appointments OWNER TO neondb_owner;

--
-- Name: clinic_accounts; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.clinic_accounts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    email character varying(255) NOT NULL,
    password_hash character varying(255) NOT NULL,
    is_verified boolean DEFAULT false,
    verification_token character varying(255),
    reset_password_token character varying(255),
    reset_password_expires timestamp without time zone,
    clinic_id uuid,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now(),
    status character varying(20) DEFAULT 'active'::character varying,
    temp_password character varying(255),
    temp_password_expires timestamp without time zone,
    last_login_at timestamp without time zone
);


ALTER TABLE public.clinic_accounts OWNER TO neondb_owner;

--
-- Name: clinics; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.clinics (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name character varying(255) NOT NULL,
    description text,
    address text NOT NULL,
    phone character varying(20),
    email character varying(255),
    website character varying(255),
    working_hours text,
    logo_url text,
    photos text[],
    is_hidden boolean DEFAULT false,
    user_id character varying,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now(),
    inn character varying(12),
    ogrn character varying(15),
    phone_extra character varying(20),
    profile character varying(100),
    whatsapp character varying(255),
    telegram character varying(255),
    youtube character varying(255),
    vk character varying(255),
    advantages text[],
    legal_name character varying(255),
    deleted_at timestamp without time zone,
    service_prices jsonb,
    city character varying(100),
    created_by_admin_id character varying,
    is_direct_created boolean DEFAULT false,
    working_hours_structured jsonb,
    license_data jsonb,
    license_verified boolean DEFAULT false,
    license_verified_at timestamp without time zone
);


ALTER TABLE public.clinics OWNER TO neondb_owner;

--
-- Name: doctor_education; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.doctor_education (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    doctor_id uuid NOT NULL,
    institution character varying(255) NOT NULL,
    year character varying(10) NOT NULL,
    specialty character varying(255) NOT NULL,
    description text,
    sort_order integer DEFAULT 0
);


ALTER TABLE public.doctor_education OWNER TO neondb_owner;

--
-- Name: doctor_professional_development; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.doctor_professional_development (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    doctor_id uuid NOT NULL,
    institution character varying(255) NOT NULL,
    period character varying(100) NOT NULL,
    title character varying(255) NOT NULL,
    description text,
    sort_order integer DEFAULT 0
);


ALTER TABLE public.doctor_professional_development OWNER TO neondb_owner;

--
-- Name: doctor_work_experience; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.doctor_work_experience (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    doctor_id uuid NOT NULL,
    institution character varying(255) NOT NULL,
    period character varying(100) NOT NULL,
    "position" character varying(255) NOT NULL,
    sort_order integer DEFAULT 0
);


ALTER TABLE public.doctor_work_experience OWNER TO neondb_owner;

--
-- Name: doctors; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.doctors (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    first_name character varying(100) NOT NULL,
    last_name character varying(100) NOT NULL,
    middle_name character varying(100),
    specialties text[] NOT NULL,
    experience text,
    practice_start_year integer,
    qualification character varying(255),
    consultation_price numeric(10,2),
    treatment_profiles text[],
    photo_url text,
    is_hidden boolean DEFAULT false,
    clinic_id uuid,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now(),
    academic_degree character varying(255)
);


ALTER TABLE public.doctors OWNER TO neondb_owner;

--
-- Name: email_verifications; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.email_verifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    email character varying(255) NOT NULL,
    code character varying(10) NOT NULL,
    is_used boolean DEFAULT false,
    expires_at timestamp without time zone NOT NULL,
    created_at timestamp without time zone DEFAULT now()
);


ALTER TABLE public.email_verifications OWNER TO neondb_owner;

--
-- Name: license_files; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.license_files (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    clinic_id uuid NOT NULL,
    license_number character varying(100) NOT NULL,
    license_type character varying(100) NOT NULL,
    issue_date timestamp without time zone NOT NULL,
    expiry_date timestamp without time zone,
    organization_name character varying(255) NOT NULL,
    activities jsonb DEFAULT '[]'::jsonb,
    file_name character varying(255) NOT NULL,
    file_url text NOT NULL,
    file_size integer,
    mime_type character varying(100),
    uploaded_by character varying(255),
    notes text,
    status character varying(20) DEFAULT 'active'::character varying,
    is_verified boolean DEFAULT false,
    verified_by character varying(255),
    verified_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);


ALTER TABLE public.license_files OWNER TO neondb_owner;

--
-- Name: phone_verifications; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.phone_verifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    phone character varying(20) NOT NULL,
    code character varying(10) NOT NULL,
    method character varying(10) NOT NULL,
    is_used boolean DEFAULT false,
    expires_at timestamp without time zone NOT NULL,
    created_at timestamp without time zone DEFAULT now()
);


ALTER TABLE public.phone_verifications OWNER TO neondb_owner;

--
-- Name: promotions; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.promotions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title character varying(255) NOT NULL,
    description text NOT NULL,
    start_date timestamp without time zone NOT NULL,
    end_date timestamp without time zone NOT NULL,
    is_hidden boolean DEFAULT false,
    clinic_id uuid NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now(),
    original_price numeric(10,2),
    discount_price numeric(10,2)
);


ALTER TABLE public.promotions OWNER TO neondb_owner;

--
-- Name: registration_requests; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.registration_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    city character varying(100) NOT NULL,
    clinic_name character varying(255) NOT NULL,
    clinic_address text,
    representative_name character varying(255) NOT NULL,
    "position" character varying(255),
    phone character varying(20) NOT NULL,
    email character varying(255) NOT NULL,
    is_phone_verified boolean DEFAULT false,
    status character varying(20) DEFAULT 'pending'::character varying,
    rejection_reason text,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now(),
    created_user_id character varying,
    created_clinic_id uuid
);


ALTER TABLE public.registration_requests OWNER TO neondb_owner;

--
-- Name: review_responses; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.review_responses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    review_id uuid NOT NULL,
    author character varying(255) NOT NULL,
    content text NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);


ALTER TABLE public.review_responses OWNER TO neondb_owner;

--
-- Name: reviews; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.reviews (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    author character varying(255) NOT NULL,
    email character varying(255),
    rating integer NOT NULL,
    content text NOT NULL,
    type character varying(20) NOT NULL,
    target_id uuid,
    status character varying(20) DEFAULT 'pending'::character varying,
    rejection_reason text,
    verified boolean DEFAULT false,
    clinic_id uuid NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now(),
    admin_comment text,
    moderated_at timestamp without time zone
);


ALTER TABLE public.reviews OWNER TO neondb_owner;

--
-- Name: services; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.services (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name character varying(255) NOT NULL,
    description text,
    category character varying(100) NOT NULL,
    price numeric(10,2) NOT NULL,
    clinic_id uuid NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now(),
    is_hidden boolean DEFAULT false
);


ALTER TABLE public.services OWNER TO neondb_owner;

--
-- Name: sessions; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.sessions (
    sid character varying NOT NULL,
    sess jsonb NOT NULL,
    expire timestamp without time zone NOT NULL
);


ALTER TABLE public.sessions OWNER TO neondb_owner;

--
-- Name: user_notifications; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.user_notifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    subject character varying(255) NOT NULL,
    message text NOT NULL,
    recipients jsonb NOT NULL,
    sent_by character varying(255) NOT NULL,
    sent_at timestamp without time zone DEFAULT now(),
    created_at timestamp without time zone DEFAULT now()
);


ALTER TABLE public.user_notifications OWNER TO neondb_owner;

--
-- Name: users; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.users (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    full_name character varying(255) NOT NULL,
    "position" character varying(255),
    phone character varying(20),
    email character varying(255) NOT NULL,
    city character varying(100),
    profile_image_url text,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now(),
    password character varying(255),
    role character varying(20) DEFAULT 'admin'::character varying,
    is_email_verified boolean DEFAULT false,
    is_phone_verified boolean DEFAULT false,
    status character varying(20) DEFAULT 'active'::character varying,
    last_login_at timestamp without time zone,
    temp_password character varying(255),
    temp_password_expires timestamp without time zone,
    reset_password_token character varying(255),
    reset_password_expires timestamp without time zone
);


ALTER TABLE public.users OWNER TO neondb_owner;

--
-- Data for Name: appointments; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.appointments (id, client_name, client_phone, client_email, appointment_date, service_id, doctor_id, clinic_id, status, notes, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: clinic_accounts; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.clinic_accounts (id, email, password_hash, is_verified, verification_token, reset_password_token, reset_password_expires, clinic_id, created_at, updated_at, status, temp_password, temp_password_expires, last_login_at) FROM stdin;
\.


--
-- Data for Name: clinics; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.clinics (id, name, description, address, phone, email, website, working_hours, logo_url, photos, is_hidden, user_id, created_at, updated_at, inn, ogrn, phone_extra, profile, whatsapp, telegram, youtube, vk, advantages, legal_name, deleted_at, service_prices, city, created_by_admin_id, is_direct_created, working_hours_structured, license_data, license_verified, license_verified_at) FROM stdin;
dd42b817-144e-40fc-8776-cb815c2f8176	111	ghbdtn	1111111	+7 (111) 111-11-11	123@mai.ru	\N	Пн-Вс: 10:00-18:00	\N	\N	f	\N	2025-08-06 19:13:12.686742	2025-08-06 19:13:12.686742	\N	\N	\N	plastic-surgery	\N	\N	\N	\N	{}	\N	\N	{}	\N	\N	t	{"friday": {"isOpen": true, "openTime": "10:00", "closeTime": "18:00"}, "monday": {"isOpen": true, "openTime": "10:00", "closeTime": "18:00"}, "sunday": {"isOpen": true, "openTime": "10:00", "closeTime": "18:00"}, "tuesday": {"isOpen": true, "openTime": "10:00", "closeTime": "18:00"}, "saturday": {"isOpen": true, "openTime": "10:00", "closeTime": "18:00"}, "template": "daily", "thursday": {"isOpen": true, "openTime": "10:00", "closeTime": "18:00"}, "wednesday": {"isOpen": true, "openTime": "10:00", "closeTime": "18:00"}}	\N	f	\N
69884870-fd61-47d1-b0d6-fb8d28213e14	новая	\N	новая 23	+7 (999) 999-99-99	\N	\N		\N	{}	f	dd5142f7-1dfb-4aa7-b280-04982f21ff3d	2025-08-06 07:23:31.888943	2025-08-06 13:40:06.045	\N	\N	\N	plastic-surgery	\N	\N	\N	\N	\N	Новая	\N	\N	\N	\N	f	\N	\N	f	\N
c128947c-1ccc-4819-955d-c535bcf0644e	Новая	\N	Новая	+7 (964) 146-68-40	\N	\N		\N	{}	f	f8e1f49e-6db9-4605-a9c1-b6e610abcc98	2025-08-06 15:29:33.855745	2025-08-06 18:56:07.115	\N	\N	\N	plastic-surgery	\N	\N	\N	\N	{online,lab,stationary,installment}	\N	\N	{"Уменьшение груди (Редукционная маммопластика)": "200000", "Увеличение груди (Аугментационная маммопластика)": "100000"}	\N	\N	f	\N	\N	f	\N
33704136-fb0c-48ca-b85d-6c8e0dc73e58	fff		Краснодао	+7 (999) 999-99-99			\N	\N	{}	f	f8e1f49e-6db9-4605-a9c1-b6e610abcc98	2025-08-06 19:13:37.87598	2025-08-06 19:13:37.87598				plastic-surgery					\N		\N	\N	\N	\N	f	"null"	\N	f	\N
80a4be5c-5c87-4a1e-aa46-c9dce0d16acb	авававав	\N	вававаа	+7 (444) 444-44-44	\N	\N	\N	\N	\N	f	\N	2025-08-06 19:17:30.151916	2025-08-06 19:17:30.151916	\N	\N	\N	plastic-surgery	\N	\N	\N	\N	{}	\N	\N	{}	\N	\N	t	\N	\N	f	\N
bdbe6fe7-0669-432b-9263-061945c0decd	444444	\N	вававававава	+7 (333) 333-33-33	\N	\N	Пн-Вс: 10:00-18:00	\N	{}	f	f8e1f49e-6db9-4605-a9c1-b6e610abcc98	2025-08-06 19:18:16.930585	2025-08-06 19:20:02.918	\N	\N	\N	plastic-surgery	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	f	{"friday": {"isOpen": true, "openTime": "10:00", "closeTime": "18:00"}, "monday": {"isOpen": true, "openTime": "10:00", "closeTime": "18:00"}, "sunday": {"isOpen": true, "openTime": "10:00", "closeTime": "18:00"}, "tuesday": {"isOpen": true, "openTime": "10:00", "closeTime": "18:00"}, "saturday": {"isOpen": true, "openTime": "10:00", "closeTime": "18:00"}, "template": "daily", "thursday": {"isOpen": true, "openTime": "10:00", "closeTime": "18:00"}, "wednesday": {"isOpen": true, "openTime": "10:00", "closeTime": "18:00"}}	\N	f	\N
50fea969-3782-44fb-aaf1-6889372c475b	вавава	вавав	вавававава	+7 (444) 444-44-44	\N	\N	Пн-Пт: 00:00-24:00, Сб-Вс: 10:00-18:00	/uploads/clinic-logos/clinic-logo_756a813a-c712-4e61-aefb-b3fb162e900d.png	{/uploads/clinic-photos/clinic-photo_8926a877-32d5-4e71-b2e7-32a084748587.jpg}	f	f8e1f49e-6db9-4605-a9c1-b6e610abcc98	2025-08-06 19:20:23.641933	2025-08-06 21:16:13.77	\N	\N	\N	plastic-surgery	\N	\N	\N	\N	{}	вава	\N	{}	\N	\N	t	{"friday": {"isOpen": true, "openTime": "00:00", "closeTime": "24:00"}, "monday": {"isOpen": true, "openTime": "00:00", "closeTime": "24:00"}, "sunday": {"isOpen": true, "openTime": "10:00", "closeTime": "18:00"}, "tuesday": {"isOpen": true, "openTime": "00:00", "closeTime": "24:00"}, "saturday": {"isOpen": true, "openTime": "10:00", "closeTime": "18:00"}, "template": "weekends", "thursday": {"isOpen": true, "openTime": "00:00", "closeTime": "24:00"}, "wednesday": {"isOpen": true, "openTime": "00:00", "closeTime": "24:00"}}	\N	f	\N
57eb23b5-1bc2-4831-a6de-d2a3f73efe41	Новая клиника	Привет пока надо нет	Краснодар	+7 (999) 999-99-99	m@mail.ru	\N	Пн-Сб: 09:00-18:00	\N	{}	f	dd5142f7-1dfb-4aa7-b280-04982f21ff3d	2025-08-05 21:19:51.763145	2025-08-06 07:32:40.368	\N	\N	\N	plastic-surgery	\N	\N	\N	\N	{}	Новая клиника	\N	{}	\N	\N	t	{"friday": {"isOpen": true, "openTime": "09:00", "closeTime": "18:00"}, "monday": {"isOpen": true, "openTime": "09:00", "closeTime": "18:00"}, "sunday": {"isOpen": false, "openTime": "", "closeTime": ""}, "tuesday": {"isOpen": true, "openTime": "09:00", "closeTime": "18:00"}, "saturday": {"isOpen": true, "openTime": "09:00", "closeTime": "18:00"}, "template": "custom", "thursday": {"isOpen": true, "openTime": "09:00", "closeTime": "18:00"}, "wednesday": {"isOpen": true, "openTime": "09:00", "closeTime": "18:00"}}	\N	f	\N
\.


--
-- Data for Name: doctor_education; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.doctor_education (id, doctor_id, institution, year, specialty, description, sort_order) FROM stdin;
e5127b65-0155-49ae-94a1-5462911442aa	ebcea2d7-df4d-4c10-8a62-2a4c7000b3bf	Люда	2012	Хирургия	Да	0
\.


--
-- Data for Name: doctor_professional_development; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.doctor_professional_development (id, doctor_id, institution, period, title, description, sort_order) FROM stdin;
32616ae9-dd5c-49a1-972c-e90e34db5024	ebcea2d7-df4d-4c10-8a62-2a4c7000b3bf	Макстм	2013	Повышения по пластике	Был много раз	0
\.


--
-- Data for Name: doctor_work_experience; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.doctor_work_experience (id, doctor_id, institution, period, "position", sort_order) FROM stdin;
210c0b44-5118-49c4-82fc-6f9550eccfdc	ebcea2d7-df4d-4c10-8a62-2a4c7000b3bf	Люда	2010-2011	Терапевт	0
\.


--
-- Data for Name: doctors; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.doctors (id, first_name, last_name, middle_name, specialties, experience, practice_start_year, qualification, consultation_price, treatment_profiles, photo_url, is_hidden, clinic_id, created_at, updated_at, academic_degree) FROM stdin;
54e3aa2e-0a8f-4998-bf6e-ce9885d51566	ввв	ввввв		{"Пластический хирург"}	Стаж 15 лет	2010		3000.00	{}	/uploads/doctor-photos/doctor-photo_1a949e6c-5a8f-4930-8c20-99d9897035c9.jpg	f	c128947c-1ccc-4819-955d-c535bcf0644e	2025-08-06 18:08:11.113308	2025-08-06 18:56:06.894	
ebcea2d7-df4d-4c10-8a62-2a4c7000b3bf	Евгения	Евгения	Егвнения	{"Пластический хирург"}	Стаж 36 лет, Вторая категория	1989	Вторая категория	1000.00	{"Пластика груди","Пластика лица",Липофилинг,"Липосакция спины","Липосакция шеи"}	/uploads/doctor-photos/doctor-photo_5b587970-d337-4788-b93d-f96af9a99ccf.jpg	f	c128947c-1ccc-4819-955d-c535bcf0644e	2025-08-06 18:13:12.995943	2025-08-06 18:56:06.744	Кандидат медицинских наук
248a12df-7732-4214-b895-793879fbbb15	Макс	Максим		{"Пластический хирург"}	Стаж 25 лет	2000		2000.00	{}	/uploads/doctor-photos/doctor-photo_573efeb0-7da8-432c-81cf-e7076eef8f28.jpg	f	c128947c-1ccc-4819-955d-c535bcf0644e	2025-08-06 18:10:07.710153	2025-08-06 18:56:06.82	
\.


--
-- Data for Name: email_verifications; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.email_verifications (id, email, code, is_used, expires_at, created_at) FROM stdin;
175efb77-70ee-4309-b932-83a2a07a8465	maxonn2007@yandex.ru	1698	t	2025-08-05 07:53:55.556	2025-08-05 07:38:55.590068
440c72de-f30c-4f45-a4a2-e6a1323d64bf	m@rogachev.com	6923	t	2025-08-05 08:33:26.953	2025-08-05 08:18:26.986595
57c3f4aa-145d-4079-8818-3e4c41a0d37b	maxonn2007@yandex.ru	1402	t	2025-08-05 20:26:32.294	2025-08-05 20:11:32.326594
\.


--
-- Data for Name: license_files; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.license_files (id, clinic_id, license_number, license_type, issue_date, expiry_date, organization_name, activities, file_name, file_url, file_size, mime_type, uploaded_by, notes, status, is_verified, verified_by, verified_at, created_at, updated_at) FROM stdin;
a9dc345a-11d7-472c-8bce-aaf5e52f2fea	69884870-fd61-47d1-b0d6-fb8d28213e14	3493949394	medical	2025-08-01 00:00:00	\N	34343434343	""	license_3493949394.pdf	/uploads/licenses/license_3a63ec0d-4f5a-4768-a89c-634649a9de1e.pdf	1024	application/pdf	dd5142f7-1dfb-4aa7-b280-04982f21ff3d	\N	active	f	\N	\N	2025-08-06 07:33:40.219342	2025-08-06 07:33:40.219342
\.


--
-- Data for Name: phone_verifications; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.phone_verifications (id, phone, code, method, is_used, expires_at, created_at) FROM stdin;
cc0ca6e8-c7e1-47c3-9706-56f3787860d2	(964) 146-68-40	5743	sms	f	2025-08-02 20:40:36.001	2025-08-02 20:25:36.035133
061e5676-2f0b-4640-9798-159ace56e21a	+79991234567	5155	sms	f	2025-08-02 20:41:07.326	2025-08-02 20:26:07.360973
aa69a4eb-5394-4024-b5c8-b97c88f525f4	79991234567	7127	sms	f	2025-08-02 20:41:29.005	2025-08-02 20:26:29.28277
2fb1fca5-b82b-48ce-a474-92af9d81f201	(964) 146-68-40	3036	sms	f	2025-08-02 20:42:25.024	2025-08-02 20:27:25.057163
84fcd323-f69c-4f65-807c-0951eaab4844	(964) 146-68-40	9620	call	f	2025-08-02 20:43:03.528	2025-08-02 20:28:03.781552
55c76dbe-3ea7-4b38-9fa9-3865088260bf	(964) 146-68-40	8625	sms	f	2025-08-02 20:43:04.909	2025-08-02 20:28:04.942394
d85b0cd9-84d0-4b00-8042-8a00f6caca85	(964) 146-68-40	4610	call	f	2025-08-02 20:43:17.932	2025-08-02 20:28:17.967312
eddd567d-0ae0-4222-8128-21b0da2fa449	(964) 146-68-40	3752	sms	f	2025-08-02 20:43:21.614	2025-08-02 20:28:21.648956
b441dfef-3d07-49ab-b51f-f9f3dc524764	(964) 146-68-40	9093	call	f	2025-08-02 20:43:39.872	2025-08-02 20:28:40.130831
8a51e4fc-8941-47a9-8d80-2e75f77b6377	(964) 146-68-40	7719	sms	f	2025-08-02 20:43:40.789	2025-08-02 20:28:41.049826
6e93d81f-4aa4-47ec-b960-5f9d8f0d6b62	+7 (964) 146-68-40	3676	sms	t	2025-08-02 20:49:16.003	2025-08-02 20:34:16.037561
9fd015b9-0596-4a5f-a745-448d109133dc	+7 (964) 146-68-40	9098	call	f	2025-08-02 20:49:47.768	2025-08-02 20:34:48.027625
11e0c0fb-5b4d-4204-b99c-b115898a4a72	+7 (964) 146-68-40	8560	sms	f	2025-08-02 20:53:05.586	2025-08-02 20:38:05.621192
21f28699-a760-45ee-9742-828472569bd2	+7 (999) 123-45-67	7395	call	f	2025-08-02 21:10:38.455	2025-08-02 20:55:38.726784
683dd765-6f9d-4b50-94f9-67b8283b305d	+7 (999) 123-45-67	7974	sms	f	2025-08-02 21:10:39.679	2025-08-02 20:55:39.713888
a4b4c085-ab8e-4076-9f64-e94923ccc286	+7 (999) 123-45-67	6241	call	f	2025-08-02 21:10:50.74	2025-08-02 20:55:50.997714
0ce047c3-bbb7-4d77-8a24-dd82bf4e5917	+7 (999) 123-45-67	2387	call	f	2025-08-02 21:11:01.533	2025-08-02 20:56:01.794663
bba7e0e1-4519-4df1-b376-1491b5acc64a	+7 (999) 123-45-67	8708	call	f	2025-08-02 21:12:01.691	2025-08-02 20:57:01.952561
51534616-ec0e-4948-8201-95418b941f71	+7 (999) 123-45-67	7851	call	f	2025-08-02 21:12:11.358	2025-08-02 20:57:11.392942
b6c487a1-318d-4b46-ad9e-2f997ee2cb7d	+7 (999) 123-45-67	4813	sms	f	2025-08-02 21:12:12.262	2025-08-02 20:57:12.29679
310855e5-1829-4a0f-8b49-5807ae4e5914	+7 (999) 123-45-67	3697	call	f	2025-08-02 21:12:27.39	2025-08-02 20:57:27.652113
db1bc3b8-d9ce-4d9d-9d78-c38af1a92fb9	+7 (999) 123-45-67	1718	sms	f	2025-08-02 21:12:42.157	2025-08-02 20:57:42.192049
e123cf54-8cf7-4c5f-bea3-31eac0a87d25	+7 (999) 888-77-66	6829	sms	f	2025-08-02 21:12:59.026	2025-08-02 20:57:59.06086
f4ff1f4a-2c53-4352-ade3-1498d1b81661	+7 (999) 123-45-67	1855	sms	f	2025-08-02 21:21:40.374	2025-08-02 21:06:40.409352
ecda95d3-4c32-4681-90e6-fb9cf9010432	+7 (999) 123-45-67	8542	call	f	2025-08-02 21:22:05.485	2025-08-02 21:07:05.765446
25fac5a8-4ccc-4a5f-9cc3-c587431a1be3	+7 (999) 888-77-66	5787	call	f	2025-08-02 21:22:30.562	2025-08-02 21:07:30.817815
9e142085-d6aa-43b1-9e1d-1f0b03db75e2	+7 (911) 555-44-33	3169	call	f	2025-08-02 21:22:33.44	2025-08-02 21:07:33.476582
a593c855-8285-4512-81d7-bfc848f8d1cb	+7 (999) 123-45-67	3946	call	f	2025-08-02 21:24:49.818	2025-08-02 21:09:50.09157
394a7d35-d95a-4bc7-b4b0-9b09f29c899c	+7 (999) 555-44-33	3305	call	f	2025-08-02 21:25:56.917	2025-08-02 21:10:57.190605
3de77b68-7055-435a-82e0-ca142053ab43	+7 (999) 888-77-66	6571	call	f	2025-08-02 21:26:58.19	2025-08-02 21:11:58.484021
b7270ba9-87c6-438a-b17c-2b1fba1582bd	+7 (999) 123-45-67	5325	call	f	2025-08-02 21:29:16.91	2025-08-02 21:14:17.166491
ed8cbcdf-a14f-4fe5-bbd6-1b0a3d88a3f5	+7 (964) 146-68-40	9115	call	f	2025-08-02 21:30:56.848	2025-08-02 21:15:56.881904
629fd3e6-7ecd-474c-a1bc-d7de7a01995b	+7 (964) 146-68-40	2019	call	f	2025-08-02 21:31:00.131	2025-08-02 21:16:00.164914
00119b13-e875-4699-8694-85aec3c4785a	+7 (964) 146-68-40	8418	call	f	2025-08-02 21:31:40.411	2025-08-02 21:16:42.692529
59ed9881-6970-4d2d-bd3c-cc0d8da3013b	+7 (964) 146-68-40	2915	call	f	2025-08-02 21:31:52.165	2025-08-02 21:16:52.199513
3d0de950-b0a7-4944-9a12-b9a2b4162672	+7 (964) 146-68-40	3745	call	f	2025-08-02 21:34:01.132	2025-08-02 21:19:01.171003
5b869f89-9966-4972-805d-0804101369c9	+7 (964) 146-68-40	5299	sms	f	2025-08-02 21:36:10.202	2025-08-02 21:21:12.83807
0032a9db-a206-4051-b688-2dd003e8a29a	+7 (964) 146-68-40	6518	call	f	2025-08-02 21:43:03.295	2025-08-02 21:28:03.893258
53225bf7-0bad-4c6a-8ead-5b0b4b9fd8bf	+7 (964) 146-68-40	5643	sms	t	2025-08-02 21:44:01.274	2025-08-02 21:29:01.607069
309d04c1-9452-4c63-828d-88cd635f17e4	+7 (964) 146-68-40	5884	call	f	2025-08-02 21:47:30.162	2025-08-02 21:32:32.454404
dc4906bd-db3f-4d7a-98a9-3af0d2f903ec	+7 (964) 146-68-40	9292	call	f	2025-08-02 21:50:11.325	2025-08-02 21:35:11.359983
9f831d77-75d4-4981-b511-b85923666ef2	+7 (964) 146-68-40	7354	call	f	2025-08-02 21:50:33.449	2025-08-02 21:35:33.483443
43ae7d46-0eff-461a-b07b-86f049b7a548	+7 (964) 146-68-40	4300	sms	t	2025-08-02 21:52:30.78	2025-08-02 21:37:31.034417
22495629-d71e-4f49-a28e-2c523ad87507	+7 (964) 146-68-40	7062	call	f	2025-08-03 05:07:36.15	2025-08-03 04:52:36.183884
1404011f-eca7-4d86-9e98-45d2791d65ce	79641466840	1084	call	t	2025-08-02 21:51:16.955	2025-08-02 21:36:17.226492
428838ba-2322-4293-b5b0-360ec7f45732	+7 (964) 146-68-40	3109	call	f	2025-08-03 16:09:53.899	2025-08-03 15:54:53.932777
a05afe60-f455-44e6-95fe-c7ac91e7052f	+7 (964) 146-68-40	1475	call	f	2025-08-03 16:59:59.502	2025-08-03 16:44:59.534375
237dc07b-6105-45e6-8957-5842dc7eaf38	79999999999	6140	call	f	2025-08-03 19:45:43.503	2025-08-03 19:30:43.781072
1ad9a8ff-b945-48d7-b139-a6d5642beb9c	+7 (999) 999-99-99	8913	sms	f	2025-08-03 19:45:57.231	2025-08-03 19:30:59.491484
a547695f-d444-435c-8ffe-61189aa982ca	+7 (964) 146-68-40	8403	sms	t	2025-08-05 07:53:31.994	2025-08-05 07:38:32.032344
af22c43e-07e4-4b8c-91cc-de712e6ac1de	+7 (964) 146-68-40	5328	sms	t	2025-08-05 20:25:25.162	2025-08-05 20:10:25.196271
e7484513-96fa-4326-80ec-b6ca4778fd7c	+7 (964) 146-68-40	1439	sms	f	2025-08-06 07:54:21.044	2025-08-06 07:39:21.077075
db8273b1-17ff-4ac5-9010-455923e5572f	+7 (964) 146-68-40	3870	sms	t	2025-08-06 08:10:59.114	2025-08-06 07:55:59.361368
\.


--
-- Data for Name: promotions; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.promotions (id, title, description, start_date, end_date, is_hidden, clinic_id, created_at, updated_at, original_price, discount_price) FROM stdin;
\.


--
-- Data for Name: registration_requests; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.registration_requests (id, city, clinic_name, clinic_address, representative_name, "position", phone, email, is_phone_verified, status, rejection_reason, created_at, updated_at, created_user_id, created_clinic_id) FROM stdin;
\.


--
-- Data for Name: review_responses; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.review_responses (id, review_id, author, content, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: reviews; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.reviews (id, author, email, rating, content, type, target_id, status, rejection_reason, verified, clinic_id, created_at, updated_at, admin_comment, moderated_at) FROM stdin;
\.


--
-- Data for Name: services; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.services (id, name, description, category, price, clinic_id, created_at, updated_at, is_hidden) FROM stdin;
\.


--
-- Data for Name: sessions; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.sessions (sid, sess, expire) FROM stdin;
\.


--
-- Data for Name: user_notifications; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.user_notifications (id, subject, message, recipients, sent_by, sent_at, created_at) FROM stdin;
\.


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.users (id, full_name, "position", phone, email, city, profile_image_url, created_at, updated_at, password, role, is_email_verified, is_phone_verified, status, last_login_at, temp_password, temp_password_expires, reset_password_token, reset_password_expires) FROM stdin;
f8e1f49e-6db9-4605-a9c1-b6e610abcc98	Тест Тестович Тестовый	Директор	+7 (964) 146-68-40	maxonn2007@yande.ru	\N	\N	2025-08-06 08:00:55.774151	2025-08-06 08:00:55.774151	XQDHCB7R	admin	t	t	active	\N	\N	\N	\N	\N
dd5142f7-1dfb-4aa7-b280-04982f21ff3d	Виктор 	Руководиьель	+7 (999) 123-45-67	admin@pricedoc.ru	Калуга	https://pricedoc.ru/upload/iblock/a02/c5tsl61jttmc2vbhjy3d519iq1375q09.jpg	2025-08-01 20:44:24.585935	2025-08-06 13:40:28.449	\N	admin	f	f	active	\N	\N	\N	\N	\N
84b24437-6d4c-4e63-9b49-60d2bc431bb4	Рогачев Максим	Руководитель	+7 (999) 123-45-67	admin@example.com	Москва	\N	2025-08-01 20:16:59.807078	2025-08-03 14:25:13.571	\N	admin	f	f	active	\N	\N	\N	\N	\N
bb4bda02-326a-44fb-8b7d-8579c4738d00	Демченко	Директор	+7 (964) 146-68-40	maxonn2007@yandex.ru	\N	\N	2025-08-03 16:46:27.932002	2025-08-05 20:12:00.877	$2b$10$yQ6yla0gQoFm9fV/rkOu.e6wFxkh1pCGXB3/lxvJHxD8RXqrzT2My	admin	t	t	active	\N	\N	\N	\N	\N
\.


--
-- Name: appointments appointments_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT appointments_pkey PRIMARY KEY (id);


--
-- Name: clinic_accounts clinic_accounts_email_unique; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.clinic_accounts
    ADD CONSTRAINT clinic_accounts_email_unique UNIQUE (email);


--
-- Name: clinic_accounts clinic_accounts_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.clinic_accounts
    ADD CONSTRAINT clinic_accounts_pkey PRIMARY KEY (id);


--
-- Name: clinics clinics_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.clinics
    ADD CONSTRAINT clinics_pkey PRIMARY KEY (id);


--
-- Name: doctor_education doctor_education_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.doctor_education
    ADD CONSTRAINT doctor_education_pkey PRIMARY KEY (id);


--
-- Name: doctor_professional_development doctor_professional_development_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.doctor_professional_development
    ADD CONSTRAINT doctor_professional_development_pkey PRIMARY KEY (id);


--
-- Name: doctor_work_experience doctor_work_experience_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.doctor_work_experience
    ADD CONSTRAINT doctor_work_experience_pkey PRIMARY KEY (id);


--
-- Name: doctors doctors_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.doctors
    ADD CONSTRAINT doctors_pkey PRIMARY KEY (id);


--
-- Name: email_verifications email_verifications_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.email_verifications
    ADD CONSTRAINT email_verifications_pkey PRIMARY KEY (id);


--
-- Name: license_files license_files_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.license_files
    ADD CONSTRAINT license_files_pkey PRIMARY KEY (id);


--
-- Name: phone_verifications phone_verifications_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.phone_verifications
    ADD CONSTRAINT phone_verifications_pkey PRIMARY KEY (id);


--
-- Name: promotions promotions_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.promotions
    ADD CONSTRAINT promotions_pkey PRIMARY KEY (id);


--
-- Name: registration_requests registration_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.registration_requests
    ADD CONSTRAINT registration_requests_pkey PRIMARY KEY (id);


--
-- Name: review_responses review_responses_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.review_responses
    ADD CONSTRAINT review_responses_pkey PRIMARY KEY (id);


--
-- Name: reviews reviews_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.reviews
    ADD CONSTRAINT reviews_pkey PRIMARY KEY (id);


--
-- Name: services services_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.services
    ADD CONSTRAINT services_pkey PRIMARY KEY (id);


--
-- Name: sessions sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.sessions
    ADD CONSTRAINT sessions_pkey PRIMARY KEY (sid);


--
-- Name: user_notifications user_notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.user_notifications
    ADD CONSTRAINT user_notifications_pkey PRIMARY KEY (id);


--
-- Name: users users_email_unique; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_unique UNIQUE (email);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: IDX_session_expire; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX "IDX_session_expire" ON public.sessions USING btree (expire);


--
-- Name: idx_appointments_client_phone; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_appointments_client_phone ON public.appointments USING btree (client_phone);


--
-- Name: idx_appointments_clinic_id; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_appointments_clinic_id ON public.appointments USING btree (clinic_id);


--
-- Name: idx_appointments_date; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_appointments_date ON public.appointments USING btree (appointment_date);


--
-- Name: idx_appointments_doctor_id; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_appointments_doctor_id ON public.appointments USING btree (doctor_id);


--
-- Name: idx_appointments_service_id; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_appointments_service_id ON public.appointments USING btree (service_id);


--
-- Name: idx_appointments_status; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_appointments_status ON public.appointments USING btree (status);


--
-- Name: idx_clinic_accounts_email; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_clinic_accounts_email ON public.clinic_accounts USING btree (email);


--
-- Name: idx_clinic_accounts_reset_token; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_clinic_accounts_reset_token ON public.clinic_accounts USING btree (reset_password_token);


--
-- Name: idx_clinic_accounts_status; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_clinic_accounts_status ON public.clinic_accounts USING btree (status);


--
-- Name: idx_clinic_accounts_verification_token; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_clinic_accounts_verification_token ON public.clinic_accounts USING btree (verification_token);


--
-- Name: idx_clinics_created_at; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_clinics_created_at ON public.clinics USING btree (created_at);


--
-- Name: idx_clinics_created_by_admin; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_clinics_created_by_admin ON public.clinics USING btree (created_by_admin_id);


--
-- Name: idx_clinics_deleted_at; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_clinics_deleted_at ON public.clinics USING btree (deleted_at);


--
-- Name: idx_clinics_is_direct_created; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_clinics_is_direct_created ON public.clinics USING btree (is_direct_created);


--
-- Name: idx_clinics_is_hidden; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_clinics_is_hidden ON public.clinics USING btree (is_hidden);


--
-- Name: idx_clinics_name; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_clinics_name ON public.clinics USING btree (name);


--
-- Name: idx_clinics_user_id; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_clinics_user_id ON public.clinics USING btree (user_id);


--
-- Name: idx_doctor_education_doctor_id; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_doctor_education_doctor_id ON public.doctor_education USING btree (doctor_id);


--
-- Name: idx_doctor_professional_development_doctor_id; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_doctor_professional_development_doctor_id ON public.doctor_professional_development USING btree (doctor_id);


--
-- Name: idx_doctor_work_experience_doctor_id; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_doctor_work_experience_doctor_id ON public.doctor_work_experience USING btree (doctor_id);


--
-- Name: idx_doctors_clinic_hidden; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_doctors_clinic_hidden ON public.doctors USING btree (clinic_id, is_hidden);


--
-- Name: idx_doctors_clinic_id; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_doctors_clinic_id ON public.doctors USING btree (clinic_id);


--
-- Name: idx_doctors_is_hidden; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_doctors_is_hidden ON public.doctors USING btree (is_hidden);


--
-- Name: idx_doctors_name; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_doctors_name ON public.doctors USING btree (first_name, last_name);


--
-- Name: idx_doctors_practice_year; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_doctors_practice_year ON public.doctors USING btree (practice_start_year);


--
-- Name: idx_doctors_specialties; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_doctors_specialties ON public.doctors USING gin (specialties);


--
-- Name: idx_email_verifications_code; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_email_verifications_code ON public.email_verifications USING btree (code);


--
-- Name: idx_email_verifications_email; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_email_verifications_email ON public.email_verifications USING btree (email);


--
-- Name: idx_license_files_clinic_id; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_license_files_clinic_id ON public.license_files USING btree (clinic_id);


--
-- Name: idx_license_files_license_number; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_license_files_license_number ON public.license_files USING btree (license_number);


--
-- Name: idx_license_files_status; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_license_files_status ON public.license_files USING btree (status);


--
-- Name: idx_phone_verifications_code; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_phone_verifications_code ON public.phone_verifications USING btree (code);


--
-- Name: idx_phone_verifications_phone; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_phone_verifications_phone ON public.phone_verifications USING btree (phone);


--
-- Name: idx_promotions_clinic_hidden; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_promotions_clinic_hidden ON public.promotions USING btree (clinic_id, is_hidden);


--
-- Name: idx_promotions_clinic_id; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_promotions_clinic_id ON public.promotions USING btree (clinic_id);


--
-- Name: idx_promotions_dates; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_promotions_dates ON public.promotions USING btree (start_date, end_date);


--
-- Name: idx_promotions_is_hidden; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_promotions_is_hidden ON public.promotions USING btree (is_hidden);


--
-- Name: idx_registration_requests_email; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_registration_requests_email ON public.registration_requests USING btree (email);


--
-- Name: idx_registration_requests_phone; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_registration_requests_phone ON public.registration_requests USING btree (phone);


--
-- Name: idx_registration_requests_status; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_registration_requests_status ON public.registration_requests USING btree (status);


--
-- Name: idx_review_responses_review_id; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_review_responses_review_id ON public.review_responses USING btree (review_id);


--
-- Name: idx_reviews_clinic_id; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_reviews_clinic_id ON public.reviews USING btree (clinic_id);


--
-- Name: idx_reviews_created_at; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_reviews_created_at ON public.reviews USING btree (created_at);


--
-- Name: idx_reviews_rating; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_reviews_rating ON public.reviews USING btree (rating);


--
-- Name: idx_reviews_status; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_reviews_status ON public.reviews USING btree (status);


--
-- Name: idx_reviews_target_id; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_reviews_target_id ON public.reviews USING btree (target_id);


--
-- Name: idx_reviews_type; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_reviews_type ON public.reviews USING btree (type);


--
-- Name: idx_services_category; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_services_category ON public.services USING btree (category);


--
-- Name: idx_services_clinic_hidden; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_services_clinic_hidden ON public.services USING btree (clinic_id, is_hidden);


--
-- Name: idx_services_clinic_id; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_services_clinic_id ON public.services USING btree (clinic_id);


--
-- Name: idx_services_is_hidden; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_services_is_hidden ON public.services USING btree (is_hidden);


--
-- Name: idx_user_notifications_sent_at; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_user_notifications_sent_at ON public.user_notifications USING btree (sent_at);


--
-- Name: idx_user_notifications_sent_by; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_user_notifications_sent_by ON public.user_notifications USING btree (sent_by);


--
-- Name: idx_users_email; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_users_email ON public.users USING btree (email);


--
-- Name: idx_users_role; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_users_role ON public.users USING btree (role);


--
-- Name: idx_users_status; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_users_status ON public.users USING btree (status);


--
-- Name: appointments appointments_clinic_id_clinics_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT appointments_clinic_id_clinics_id_fk FOREIGN KEY (clinic_id) REFERENCES public.clinics(id);


--
-- Name: appointments appointments_doctor_id_doctors_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT appointments_doctor_id_doctors_id_fk FOREIGN KEY (doctor_id) REFERENCES public.doctors(id);


--
-- Name: appointments appointments_service_id_services_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT appointments_service_id_services_id_fk FOREIGN KEY (service_id) REFERENCES public.services(id);


--
-- Name: clinic_accounts clinic_accounts_clinic_id_clinics_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.clinic_accounts
    ADD CONSTRAINT clinic_accounts_clinic_id_clinics_id_fk FOREIGN KEY (clinic_id) REFERENCES public.clinics(id);


--
-- Name: clinics clinics_created_by_admin_id_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.clinics
    ADD CONSTRAINT clinics_created_by_admin_id_users_id_fk FOREIGN KEY (created_by_admin_id) REFERENCES public.users(id);


--
-- Name: clinics clinics_user_id_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.clinics
    ADD CONSTRAINT clinics_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: doctor_education doctor_education_doctor_id_doctors_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.doctor_education
    ADD CONSTRAINT doctor_education_doctor_id_doctors_id_fk FOREIGN KEY (doctor_id) REFERENCES public.doctors(id);


--
-- Name: doctor_professional_development doctor_professional_development_doctor_id_doctors_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.doctor_professional_development
    ADD CONSTRAINT doctor_professional_development_doctor_id_doctors_id_fk FOREIGN KEY (doctor_id) REFERENCES public.doctors(id);


--
-- Name: doctor_work_experience doctor_work_experience_doctor_id_doctors_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.doctor_work_experience
    ADD CONSTRAINT doctor_work_experience_doctor_id_doctors_id_fk FOREIGN KEY (doctor_id) REFERENCES public.doctors(id);


--
-- Name: doctors doctors_clinic_id_clinics_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.doctors
    ADD CONSTRAINT doctors_clinic_id_clinics_id_fk FOREIGN KEY (clinic_id) REFERENCES public.clinics(id);


--
-- Name: license_files license_files_clinic_id_clinics_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.license_files
    ADD CONSTRAINT license_files_clinic_id_clinics_id_fk FOREIGN KEY (clinic_id) REFERENCES public.clinics(id) ON DELETE CASCADE;


--
-- Name: promotions promotions_clinic_id_clinics_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.promotions
    ADD CONSTRAINT promotions_clinic_id_clinics_id_fk FOREIGN KEY (clinic_id) REFERENCES public.clinics(id);


--
-- Name: review_responses review_responses_review_id_reviews_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.review_responses
    ADD CONSTRAINT review_responses_review_id_reviews_id_fk FOREIGN KEY (review_id) REFERENCES public.reviews(id);


--
-- Name: reviews reviews_clinic_id_clinics_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.reviews
    ADD CONSTRAINT reviews_clinic_id_clinics_id_fk FOREIGN KEY (clinic_id) REFERENCES public.clinics(id);


--
-- Name: services services_clinic_id_clinics_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.services
    ADD CONSTRAINT services_clinic_id_clinics_id_fk FOREIGN KEY (clinic_id) REFERENCES public.clinics(id);


--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: public; Owner: cloud_admin
--

ALTER DEFAULT PRIVILEGES FOR ROLE cloud_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO neon_superuser WITH GRANT OPTION;


--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: public; Owner: cloud_admin
--

ALTER DEFAULT PRIVILEGES FOR ROLE cloud_admin IN SCHEMA public GRANT ALL ON TABLES TO neon_superuser WITH GRANT OPTION;


--
-- PostgreSQL database dump complete
--


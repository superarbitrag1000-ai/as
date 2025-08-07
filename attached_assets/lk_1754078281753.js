$(document).ready(function() {
    let currentClinicId = 1;
    let currentDoctorId = null;
    let currentPromotionId = null;
    
    // Инициализация Select2 для выпадающих списков
    $('.select2-specialties').select2({
        placeholder: "Выберите специальности",
        allowClear: true,
        tags: true
    });

    // Тестовые данные врачей по клиникам
    const doctorsData = {
        1: [
            {
                id: 1,
                photo: 'https://pricedoc.ru/upload/iblock/a02/c5tsl61jttmc2vbhjy3d519iq1375q09.jpg',
                lastName: 'Демченко',
                firstName: 'Владимир',
                middleName: 'Александрович',
                specialties: ['Хирург', 'Пластический хирург'],
                experience: 'Стаж 26 лет, Врач высшей категории',
                reviewsCount: 0,
                practiceStartYear: 1997,
                qualification: 'Врач высшей категории',
                consultationPrice: '5000',
                treatmentProfiles: ['Пластическая хирургия'],
                workExperience: [
                    { institution: 'Клиника "ЛЮДИ"', period: '2015 - н.в.', position: 'Главный врач' },
                    { institution: 'Городская больница №1', period: '2005 - 2015', position: 'Хирург' }
                ],
                education: [
                    { institution: 'Калужский государственный университет им. К.Э. Циолковского', year: '2005', specialty: 'Лечебное дело', description: 'Диплом с отличием' }
                ],
                isHidden: false
            },
            {
                id: 2,
                photo: 'https://pricedoc.ru/upload/iblock/a02/c5tsl61jttmc2vbhjy3d519iq1375q09.jpg',
                lastName: 'Головач',
                firstName: 'Виталий',
                middleName: 'Анатольевич',
                specialties: ['Терапевт', 'Кардиолог'],
                experience: 'Стаж 41 лет',
                reviewsCount: 3,
                practiceStartYear: 1982,
                qualification: '',
                consultationPrice: '3500',
                treatmentProfiles: ['Кардиология'],
                workExperience: [
                    { institution: 'Клиника "ЛЮДИ"', period: '2010 - н.в.', position: 'Кардиолог' },
                    { institution: 'Областная больница', period: '1982 - 2010', position: 'Терапевт' }
                ],
                education: [
                    { institution: 'Московский медицинский университет', year: '1982', specialty: 'Лечебное дело', description: '' }
                ],
                isHidden: false
            }
        ],
        2: [
            {
                id: 3,
                photo: 'https://pricedoc.ru/upload/iblock/a02/c5tsl61jttmc2vbhjy3d519iq1375q09.jpg',
                lastName: 'Маржохов',
                firstName: 'Астемир',
                middleName: 'Ануарович',
                specialties: ['Стоматолог', 'Ортодонт'],
                experience: '',
                reviewsCount: 0,
                practiceStartYear: 2020,
                qualification: '',
                consultationPrice: '2500',
                treatmentProfiles: ['Стоматология', 'Оrtодонтия'],
                workExperience: [
                    { institution: 'Estetic Clinic', period: '2020 - н.в.', position: 'Стоматолог' }
                ],
                education: [
                    { institution: 'Калужский медицинский колледж', year: '2020', specialty: 'Стоматология', description: '' }
                ],
                isHidden: false
            },
            {
                id: 4,
                photo: 'https://pricedoc.ru/upload/iblock/a02/c5tsl61jttmc2vbhjy3d519iq1375q09.jpg',
                lastName: 'Кожасов',
                firstName: 'Касым',
                middleName: 'Сагатович',
                specialties: ['Невролог'],
                experience: 'Стаж 26 лет, Врач высшей категории',
                reviewsCount: 0,
                practiceStartYear: 1997,
                qualification: 'Врач высшей категории',
                consultationPrice: '4000',
                treatmentProfiles: ['Неврология'],
                workExperience: [
                    { institution: 'Estetic Clinic', period: '2018 - н.в.', position: 'Невролог' },
                    { institution: 'Городская больница №2', period: '1997 - 2018', position: 'Невролог' }
                ],
                education: [
                    { institution: 'Калужский государственный университет', year: '1997', specialty: 'Лечебное дело', description: '' },
                    { institution: 'Институт повышения квалификации', year: '2005', specialty: 'Неврология', description: '' }
                ],
                isHidden: false
            }
        ],
        3: [
            {
                id: 5,
                photo: 'https://pricedoc.ru/upload/iblock/a02/c5tsl61jttmc2vbhjy3d519iq1375q09.jpg',
                lastName: 'Любченко',
                firstName: 'Анастасия',
                middleName: 'Викторовна',
                specialties: ['Гинеколог', 'Эндокринолог'],
                experience: 'Стаж 26 лет, Врач высшей категории, Доктор медицинских наук, Ученый',
                reviewsCount: 26,
                practiceStartYear: 1997,
                qualification: 'Доктор медицинских наук',
                consultationPrice: '4500',
                treatmentProfiles: ['Гинекология', 'Эндокринология'],
                workExperience: [
                    { institution: 'Новая клиника', period: '2015 - н.в.', position: 'Гинеколог-эндокринолог' },
                    { institution: 'Медицинский центр "Здоровье"', period: '2005 - 2015', position: 'Гинеколог' },
                    { institution: 'Городская больница №3', period: '1997 - 2005', position: 'Врач-интерн' }
                ],
                education: [
                    { institution: 'Калужский государственный университет', year: '1997', specialty: 'Лечебное дело', description: '' },
                    { institution: 'Московская медицинская академия', year: '2005', specialty: 'Гинекология', description: 'Кандидатская диссертация' },
                    { institution: 'Российская академия наук', year: '2015', specialty: 'Эндокринология', description: 'Докторская диссертация' }
                ],
                isHidden: true
            },
            {
                id: 6,
                photo: 'https://pricedoc.ru/upload/iblock/a02/c5tsl61jttmc2vbhjy3d519iq1375q09.jpg',
                lastName: 'Борискина',
                firstName: 'Татьяна',
                middleName: 'Анатольевна',
                specialties: ['Педиатр', 'Аллерголог'],
                experience: 'Стаж 26 лет, Врач высшей категории, Доктор медицинских наук, Ученый',
                reviewsCount: 26,
                practiceStartYear: 1997,
                qualification: 'Доктор медицинских наук',
                consultationPrice: '4000',
                treatmentProfiles: ['Педиатрия', 'Аллергология'],
                workExperience: [
                    { institution: 'Новая клиника', period: '2010 - н.в.', position: 'Педиатр-аллерголог' },
                    { institution: 'Детская городская больница', period: '1997 - 2010', position: 'Педиатр' }
                ],
                education: [
                    { institution: 'Калужский государственный университет', year: '1997', specialty: 'Педиатрия', description: '' },
                    { institution: 'Институт аллергологии и иммунологии', year: '2005', specialty: 'Аллергология', description: 'Кандидатская диссертация' },
                    { institution: 'Российская академия наук', year: '2015', specialty: 'Иммунология', description: 'Докторская диссертация' }
                ],
                isHidden: false
            }
        ]
    };

    // Тестовые данные акций по клиникам
    const promotionsData = {
        1: [
            {
                id: 1,
                title: "Скидка 20% на первичный прием",
                startDate: "2023-06-01",
                endDate: "2023-06-30",
                description: "Специальное предложение для новых клиентов - скидка 20% на первичный прием у любого специалиста клиники.",
                isHidden: false
            },
            {
                id: 2,
                title: "Комплексное отбеливание зубов",
                startDate: "2023-05-15",
                endDate: "2023-07-15",
                description: "Комплексное отбеливание зубов + бесплатная консультация стоматолога. Акция действует до 15 июля.",
                isHidden: false
            }
        ],
        2: [
            {
                id: 3,
                title: "Бесплатная консультация косметолога",
                startDate: "2023-07-01",
                endDate: "2023-07-31",
                description: "В июле бесплатная консультация врача-косметолога при покупке любого курса процедур.",
                isHidden: false
            }
        ],
        3: []
    };

    // Тестовые данные отзывов по клиникам
    const reviewsData = {
        1: [
            {
                id: 1,
                author: "marina....@....ru",
                verified: true,
                rating: 5,
                date: "20.07.2025",
                content: "Отличный врач! Сделала ринопластику, результат превзошел все ожидания. Доктор очень внимательный, все подробно объяснил, операция прошла без осложнений. Рекомендую!",
                type: "doctor",
                target: "Петров Андрей Викторович",
                specialties: ["пластический хирург", "челюстно-лицевой хирург"],
                status: "published",
                response: {
                    author: "Администратор клиники",
                    date: "21.07.2025",
                    content: "Уважаемая Марина, благодарим вас за отзыв! Мы рады, что вы остались довольны результатом и работой доктора Петрова. Желаем вам здоровья и будем рады видеть вас снова в нашей клинике!"
                }
            },
            {
                id: 2,
                author: "alex_k",
                verified: true,
                rating: 4,
                date: "18.07.2025",
                content: "Делал липосакцию в этой клинике. Результат хороший, персонал вежливый, но цены немного завышены. В целом доволен, восстановление прошло нормально.",
                type: "doctor",
                target: "Смирнова Елена Дмитриевна",
                specialties: ["пластический хирург"],
                status: "published",
                response: null
            },
            {
                id: 3,
                author: "svetlana_1985",
                verified: false,
                rating: 5,
                date: "22.07.2025",
                content: "Отличная клиника! Чисто, уютно, персонал приветливый. Делала контурную пластику, очень довольна результатом. Особенно хочу отметить администратора Анну - всегда поможет, подскажет, очень приятная в общении.",
                type: "clinic",
                target: null,
                specialties: [],
                status: "moderation",
                response: null
            },
            {
                id: 4,
                author: "user12345",
                verified: false,
                rating: 1,
                date: "15.07.2025",
                content: "Ужасный врач! Не рекомендую никому! Результат совершенно не соответствует ожиданиям.",
                type: "doctor",
                target: "Иванов Сергей Петрович",
                specialties: ["косметолог"],
                status: "rejected",
                rejectionReason: "Отзыв содержит некорректные выражения и не подтвержден фактами.",
                response: null
            }
        ],
        2: [],
        3: []
    };

    // Функция для загрузки врачей выбранной клиники
    function loadDoctors(clinicId) {
        const $doctorsList = $('#doctors-list');
        $doctorsList.empty();
        
        const doctors = doctorsData[clinicId] || [];
        
        doctors.forEach(doctor => {
            const $doctorCard = $('#doctor-template').clone().html();
            const $card = $(`<div>${$doctorCard}</div>`).find('.doctor-card');
            
            $card.attr('data-doctor-id', doctor.id);
            $card.find('.doctor-photo').attr('src', doctor.photo);
            $card.find('.doctor-name').text(`${doctor.lastName} ${doctor.firstName} ${doctor.middleName}`);
            $card.find('.doctor-specialty').text(doctor.specialties.join(', '));
            $card.find('.doctor-experience').text(doctor.experience || '-');
            $card.find('.reviews-count').text(doctor.reviewsCount === 0 ? 'нет отзывов' : `${doctor.reviewsCount} отзыва`);
            
            if (doctor.isHidden) {
                $card.find('.hide-btn')
                    .addClass('active')
                    .attr('title', 'Показать')
                    .html('<i class="fas fa-eye-slash"></i>');
            }
            
            $doctorsList.append($card);
        });
    }

    // Функция для загрузки акций выбранной клиники
    function loadPromotions(clinicId) {
        const $promotionsList = $('.promotions-list');
        $promotionsList.empty();
        
        const promotions = promotionsData[clinicId] || [];
        
        if (promotions.length === 0) {
            $promotionsList.html('<div class="no-promotions">Нет активных акций</div>');
            return;
        }
        
        promotions.forEach(promotion => {
            const startDate = formatDate(promotion.startDate);
            const endDate = formatDate(promotion.endDate);
            
            const $promotionCard = $(`
                <div class="promotion-card" data-promotion-id="${promotion.id}">
                    <div class="promotion-header">
                        <div class="promotion-title">${promotion.title}</div>
                        <div class="promotion-dates">${startDate} - ${endDate}</div>
                    </div>
                    <div class="promotion-description">${promotion.description}</div>
                    <div class="promotion-actions">
                        <div class="action-btn hide-btn" title="${promotion.isHidden ? 'Показать' : 'Скрыть'}">
                            <i class="fas ${promotion.isHidden ? 'fa-eye-slash' : 'fa-eye'}"></i>
                        </div>
                        <div class="action-btn edit-btn" title="Редактировать">
                            <i class="fas fa-pencil-alt"></i>
                        </div>
                        <div class="action-btn delete-btn" title="Удалить">
                            <i class="fas fa-trash"></i>
                        </div>
                    </div>
                </div>
            `);
            
            if (promotion.isHidden) {
                $promotionCard.addClass('hidden-promotion');
                $promotionCard.find('.hide-btn').addClass('active');
            }
            
            $promotionsList.append($promotionCard);
        });
    }

    // Функция для загрузки отзывов выбранной клиники
    function loadReviews(clinicId, filters = {}) {
        const $reviewsList = $('#reviews-list');
        $reviewsList.empty();
        
        let reviews = reviewsData[clinicId] || [];
        
        // Применяем фильтры
        if (filters.type && filters.type !== 'all') {
            reviews = reviews.filter(r => r.type === filters.type);
        }
        
        if (filters.status && filters.status !== 'all') {
            reviews = reviews.filter(r => r.status === filters.status);
        }
        
        if (filters.rating && filters.rating !== 'all') {
            reviews = reviews.filter(r => r.rating == filters.rating);
        }
        
        if (reviews.length === 0) {
            $reviewsList.html('<div class="no-reviews">Нет отзывов по выбранным критериям</div>');
            return;
        }
        
        reviews.forEach(review => {
            const stars = '★'.repeat(review.rating) + '☆'.repeat(5 - review.rating);
            
            let statusBadge = '';
            if (review.status === 'moderation') {
                statusBadge = '<span class="moderation-badge">На модерации</span>';
            } else if (review.status === 'rejected') {
                statusBadge = '<span class="rejected-badge">Отклонен</span>';
            } else if (review.verified) {
                statusBadge = '<span class="verified-badge">Проверен</span>';
            }
            
            let specialties = '';
            if (review.specialties && review.specialties.length > 0) {
                specialties = `<span class="review-specialties">${review.specialties.join(', ')}</span>`;
            }
            
            let responseForm = '';
            let editResponseBtn = '';
            
            if (review.status === 'published' || review.status === 'moderation') {
                if (review.response) {
                    editResponseBtn = `<button class="edit-response-btn" data-review-id="${review.id}">Изменить ответ</button>`;
                    responseForm = `
                        <div class="response-form" style="display: none;">
                            <textarea class="response-textarea">${review.response.content}</textarea>
                            <div class="response-actions">
                                <button class="response-cancel-btn">Отмена</button>
                                <button class="response-submit-btn" data-review-id="${review.id}">Сохранить изменения</button>
                            </div>
                        </div>
                    `;
                } else {
                    responseForm = `
                        <button class="response-btn" data-review-id="${review.id}">Ответить</button>
                        <div class="response-form" style="display: none;">
                            <textarea class="response-textarea" placeholder="Напишите ответ..."></textarea>
                            <div class="response-actions">
                                <button class="response-cancel-btn">Отмена</button>
                                <button class="response-submit-btn" data-review-id="${review.id}">Отправить ответ</button>
                            </div>
                        </div>
                    `;
                }
            }
            
            let moderationActions = '';
            if (review.status === 'moderation') {
                moderationActions = `
                    <div class="moderation-actions">
                        <button class="moderation-btn approve-btn" data-review-id="${review.id}">Опубликовать</button>
                        <button class="moderation-btn reject-btn" data-review-id="${review.id}">Отклонить</button>
                    </div>
                `;
            }
            
            let rejectionReason = '';
            if (review.status === 'rejected' && review.rejectionReason) {
                rejectionReason = `
                    <div class="rejection-reason">
                        <strong>Причина отклонения:</strong> ${review.rejectionReason}
                    </div>
                `;
            }
            
            let adminResponse = '';
            if (review.response) {
                adminResponse = `
                    <div class="admin-response">
                        <div class="response-header">
                            <span class="response-author">${review.response.author}</span>
                            <span class="response-date">${review.response.date}</span>
                        </div>
                        <div class="response-content">
                            <p>${review.response.content}</p>
                        </div>
                        ${editResponseBtn}
                    </div>
                `;
            }
            
            const reviewType = review.type === 'doctor' ? 'Отзыв о специалисте' : 'Отзыв о клинике';
            
            const $reviewCard = $(`
                <div class="review-card ${review.status}" data-review-id="${review.id}" data-status="${review.status}" data-type="${review.type}" data-rating="${review.rating}">
                    <div class="review-header">
                        <div class="review-author">
                            <span class="author-name">${review.author}</span>
                            ${statusBadge}
                        </div>
                        <div class="review-rating">${stars}</div>
                        <div class="review-date">${review.date}</div>
                    </div>
                    <div class="review-content">
                        <p>${review.content}</p>
                    </div>
                    <div class="review-meta">
                        <span class="review-type">${reviewType}</span>
                        ${review.target ? `<span class="review-target">${review.target}</span>` : ''}
                        ${specialties}
                    </div>
                    ${adminResponse}
                    ${responseForm}
                    ${moderationActions}
                    ${rejectionReason}
                </div>
            `);
            
            $reviewsList.append($reviewCard);
        });
    }

    // Функция для форматирования даты
    function formatDate(dateString) {
        const date = new Date(dateString);
        const day = date.getDate().toString().padStart(2, '0');
        const month = (date.getMonth() + 1).toString().padStart(2, '0');
        const year = date.getFullYear();
        return `${day}.${month}.${year}`;
    }
    
    // Инициализация - загрузка врачей первой клиники
    loadDoctors(currentClinicId);

    // Обработка бокового меню
  // 1. Определяем список допустимых вкладок
const validTabs = ['general-tab', 'admin-profile-tab', 'clinic-profile-tab', 
                  'services-tab', 'doctors-tab', 'promotions-tab', 
                  'clients-tab', 'reviews-tab', 'stats-tab', 'tariffs-tab']; // Добавили tariffs-tab

// 2. Функция для переключения вкладок
function switchTab(tabId, forceLoad = false) {
    if (!validTabs.includes(tabId)) {
        tabId = 'general-tab'; // Fallback на первую вкладку
    }
    
    // Обновляем UI
    $('.sidebar-link').removeClass('active');
    $(`.sidebar-link[data-tab="${tabId}"]`).addClass('active');
    $('.content-tab').hide();
    $(`#${tabId}`).show();
    
    // Сохраняем активную вкладку
    localStorage.setItem('activeTab', tabId);
    window.location.hash = tabId;
    
    // Загружаем данные при необходимости
    if (forceLoad) {
        if (tabId === 'doctors-tab') {
            loadDoctors(currentClinicId);
        } else if (tabId === 'promotions-tab') {
            loadPromotions(currentClinicId);
        } else if (tabId === 'reviews-tab') {
            loadReviews(currentClinicId);
        } else if (tabId === 'clinic-profile-tab') {
            $('#add-clinic-tab').hide();
        }
    }
}

// 3. Обработка кликов по меню
$('.sidebar-link[data-tab]').click(function(e) {
    e.preventDefault();
    const tabId = $(this).data('tab');
    switchTab(tabId, true);
});

// 4. Инициализация при загрузке страницы
$(document).ready(function() {
    const savedTab = localStorage.getItem('activeTab') || window.location.hash.substring(1);
    switchTab(savedTab, true);
});

// 5. Обработка изменения URL
window.addEventListener('hashchange', function() {
    const hash = window.location.hash.substring(1);
    switchTab(hash, true);
});

    // Обработка кнопки "Добавить клинику"
    $('.add-clinic-btn').click(function(e) {
        e.preventDefault();
        $('.content-tab').hide();
        $('#add-clinic-tab').show();
        // Убираем активность со всех пунктов меню
        $('.sidebar-link').removeClass('active');
        // Добавляем активность пункту "Профиль клиники"
        $('.sidebar-link[data-tab="clinic-profile-tab"]').addClass('active');
    });

    // Маска для телефона
    $('input[type="tel"]').mask('+7 (000) 000-00-00');

    // Обработка загрузки логотипа
    $('#clinic-logo').change(function(e) {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = function(event) {
                $('#logo-preview').attr('src', event.target.result);
                $('.logo-preview-wrapper').show();
                $('.logo-upload-hint').hide();
            }
            reader.readAsDataURL(file);
        }
    });

    // Удаление логотипа
    $('.remove-logo').click(function() {
        $('#clinic-logo').val('');
        $('.logo-preview-wrapper').hide();
        $('.logo-upload-hint').show();
        $('#logo-preview').attr('src', '');
    });

    // Обработка загрузки фотографий
    $('#clinic-photos').change(function(e) {
        const files = e.target.files;
        const previewContainer = $('#photos-preview');
        previewContainer.find('.photos-upload-hint').hide();
        
        if (files.length > 10) {
            alert('Можно загрузить не более 10 фотографий');
            return;
        }
        
        for (let i = 0; i < files.length; i++) {
            const file = files[i];
            const reader = new FileReader();
            
            reader.onload = function(event) {
                const photoContainer = $('<div class="photo-preview-container"></div>');
                const img = $('<img class="photo-preview">').attr('src', event.target.result);
                const removeBtn = $('<span class="remove-photo">&times;</span>')
                    .click(function() {
                        $(this).parent().remove();
                        // Обновляем input files
                        updateFileInput();
                    });
                
                photoContainer.append(img).append(removeBtn);
                previewContainer.append(photoContainer);
            };
            
            reader.readAsDataURL(file);
        }
    });

    // Функция для обновления input files после удаления фото
    function updateFileInput() {
        // Здесь можно реализовать логику обновления input files,
        // если нужно сохранить список выбранных файлов после удаления
        // Это требует более сложной реализации с использованием DataTransfer
    }

    // Обработка кнопок в карточке клиника
    $('.edit-btn').click(function() {
        $('.content-tab').hide();
        $('#add-clinic-tab').show();
        $('.sidebar-link').removeClass('active');
        $('.sidebar-link[data-tab="clinic-profile-tab"]').addClass('active');
        // Здесь можно загрузить данные клиники для редактирования
    });

    // Обработка кнопки активации/деактивации
    $('.deactivate-btn').click(function() {
        const isActive = $(this).hasClass('active');
        if (isActive) {
            $(this).removeClass('active');
            $(this).attr('title', 'Активировать');
            $(this).html('<i class="fas fa-eye"></i>');
        } else {
            $(this).addClass('active');
            $(this).attr('title', 'Деактивировать');
            $(this).html('<i class="fas fa-eye-slash"></i>');
        }
    });



    // Обработка кнопки "Добавить врача"
    $('#add-doctor-btn').click(function(e) {
        e.preventDefault();
        currentDoctorId = null;
        $('#doctor-form')[0].reset();
        $('.photo-preview-container').hide();
        $('.photo-upload-hint').show();
        $('#work-experience').empty();
        $('#education').empty();
        $('.select2-specialties').val(null).trigger('change');
        
        $('.content-tab').hide();
        $('#doctor-form-tab').show();
        $('.sidebar-link').removeClass('active');
        $('.sidebar-link[data-tab="doctors-tab"]').addClass('active');
    });

    // Обработка кнопки "Добавить акцию"
    $('#add-promotion-btn').click(function(e) {
        e.preventDefault();
        currentPromotionId = null;
        $('#promotion-form')[0].reset();
        $('#promotion-form-title').text('Добавление акции');
        
        $('.content-tab').hide();
        $('#promotion-form-tab').show();
        $('.sidebar-link').removeClass('active');
        $('.sidebar-link[data-tab="promotions-tab"]').addClass('active');
    });

    // Обработка загрузки фото врача
    $('#doctor-photo').change(function(e) {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = function(event) {
                $('#photo-preview').attr('src', event.target.result);
                $('.photo-preview-container').show();
                $('.photo-upload-hint').hide();
            }
            reader.readAsDataURL(file);
        }
    });

    // Удаление фото врача
    $('.remove-photo').click(function() {
        $('#doctor-photo').val('');
        $('.photo-preview-container').hide();
        $('.photo-upload-hint').show();
        $('#photo-preview').attr('src', '');
    });

    // Обработка кнопок в карточке врача
    $(document).on('click', '.edit-btn', function() {
        const doctorId = $(this).closest('.doctor-card').data('doctor-id');
        currentDoctorId = doctorId;
        
        const doctor = doctorsData[currentClinicId].find(d => d.id == doctorId);
        if (!doctor) return;
        
        // Заполнение формы данными врача
        $('#last-name').val(doctor.lastName);
        $('#first-name').val(doctor.firstName);
        $('#middle-name').val(doctor.middleName);
        $('#practice-start-year').val(doctor.practiceStartYear);
        $('#qualification').val(doctor.qualification);
        $('#consultation-price').val(doctor.consultationPrice);
        
        // Специальности и профили лечения
        $('#specialties').val(doctor.specialties).trigger('change');
        $('#treatment-profiles').val(doctor.treatmentProfiles).trigger('change');
        
        // Опыт работы
        $('#work-experience').empty();
        doctor.workExperience.forEach(exp => {
            const $expItem = $('#experience-template').clone().html();
            const $item = $(`<div>${$expItem}</div>`).find('.experience-item');
            
            $item.find('.experience-item-title').val(exp.institution);
            $item.find('.experience-item-period').val(exp.period);
            $item.find('.experience-item-position').val(exp.position);
            
            $('#work-experience').append($item);
        });
        
        // Образование
        $('#education').empty();
        doctor.education.forEach(edu => {
            const $eduItem = $('#education-template').clone().html();
            const $item = $(`<div>${$eduItem}</div>`).find('.education-item');
            
            $item.find('.education-item-title').val(edu.institution);
            $item.find('.education-item-year').val(edu.year);
            $item.find('.education-item-specialty').val(edu.specialty);
            $item.find('.education-item-description').val(edu.description);
            
            $('#education').append($item);
        });
        
        // Фото врача
        if (doctor.photo) {
            $('#photo-preview').attr('src', doctor.photo);
            $('.photo-preview-container').show();
            $('.photo-upload-hint').hide();
        }
        
        $('.content-tab').hide();
        $('#doctor-form-tab').show();
        $('.sidebar-link').removeClass('active');
        $('.sidebar-link[data-tab="doctors-tab"]').addClass('active');
    });

    // Обработка кнопки редактирования акции
    $(document).on('click', '.edit-btn', function() {
        const promotionId = $(this).closest('.promotion-card').data('promotion-id');
        currentPromotionId = promotionId;
        
        const promotion = promotionsData[currentClinicId].find(p => p.id == promotionId);
        if (!promotion) return;
        
        // Заполнение формы данными акции
        $('#promotion-title').val(promotion.title);
        $('#promotion-start-date').val(promotion.startDate);
        $('#promotion-end-date').val(promotion.endDate);
        $('#promotion-description').val(promotion.description);
        
        $('#promotion-form-title').text('Редактирование акции');
        
        $('.content-tab').hide();
        $('#promotion-form-tab').show();
        $('.sidebar-link').removeClass('active');
        $('.sidebar-link[data-tab="promotions-tab"]').addClass('active');
    });

    // Обработчик клика по кнопке "Ответить" или "Изменить ответ"
    $(document).on('click', '.response-btn, .edit-response-btn', function() {
        const $btn = $(this);
        const $reviewCard = $btn.closest('.review-card');
        const reviewId = $reviewCard.data('review-id');
        
        // Скрываем все другие формы ответов
        $('.response-form').hide();
        $('.response-btn, .edit-response-btn').show();
        
        // Находим или создаем форму
        let $form = $reviewCard.find('.response-form');
        
        // Если формы нет (для кнопки "Ответить"), создаем ее
        if ($btn.hasClass('response-btn') && $form.length === 0) {
            $form = $(`
                <div class="response-form" style="display: none;">
                    <textarea class="response-textarea" placeholder="Напишите ответ..."></textarea>
                    <div class="response-actions">
                        <button class="response-cancel-btn">Отмена</button>
                        <button class="response-submit-btn" data-review-id="${reviewId}">Отправить ответ</button>
                    </div>
                </div>
            `);
            $btn.after($form);
        }
        
        // Для кнопки "Изменить ответ" заполняем форму текущим ответом
        if ($btn.hasClass('edit-response-btn')) {
            const review = reviewsData[currentClinicId].find(r => r.id == reviewId);
            if (review && review.response) {
                $form.find('.response-textarea').val(review.response.content);
                $form.find('.response-submit-btn').text('Сохранить изменения');
            }
        }
        
        // Показываем форму и скрываем кнопку
        $form.show();
        $btn.hide();
    });

    // Обработчик клика по кнопке "Отправить ответ" или "Сохранить изменения"
    $(document).on('click', '.response-submit-btn', function() {
        const $btn = $(this);
        const $form = $btn.closest('.response-form');
        const $reviewCard = $form.closest('.review-card');
        const reviewId = $reviewCard.data('review-id');
        const responseText = $form.find('.response-textarea').val().trim();
        
        if (!responseText) {
            alert('Пожалуйста, введите текст ответа');
            return;
        }
        
        // Находим отзыв и добавляем/изменяем ответ
        const reviewIndex = reviewsData[currentClinicId].findIndex(r => r.id == reviewId);
        if (reviewIndex !== -1) {
            reviewsData[currentClinicId][reviewIndex].response = {
                author: "Администратор клиники",
                date: new Date().toLocaleDateString('ru-RU'),
                content: responseText
            };
            
            // Меняем статус отзыва на "модерации" при ответе или изменении
            reviewsData[currentClinicId][reviewIndex].status = 'moderation';
            
            // Перезагружаем отзывы
            const activeFilters = {
                type: $('#review-type-filter').val(),
                status: $('#review-status-filter').val(),
                rating: $('#review-rating-filter').val()
            };
            loadReviews(currentClinicId, activeFilters);
        }
    });

    // Обработчик клика по кнопке "Отмена"
    $(document).on('click', '.response-cancel-btn', function() {
        const $form = $(this).closest('.response-form');
        $form.hide();
        
        // Показываем соответствующую кнопку
        if ($form.prev('.edit-response-btn').length) {
            $form.prev('.edit-response-btn').show();
        } else {
            $form.prev('.response-btn').show();
        }
    });

// Обработка кнопки скрытия/показа врача
$(document).on('click', '.doctor-actions .hide-btn', function() {
    const $btn = $(this);
    const $card = $btn.closest('.doctor-card');
    const doctorId = $card.data('doctor-id');
    
    const doctor = doctorsData[currentClinicId].find(d => d.id == doctorId);
    if (!doctor) return;
    
    doctor.isHidden = !doctor.isHidden;
    
    if (doctor.isHidden) {
        $btn.addClass('active');
        $btn.attr('title', 'Показать');
        $btn.html('<i class="fas fa-eye-slash"></i>');
        $card.addClass('hidden-doctor');
    } else {
        $btn.removeClass('active');
        $btn.attr('title', 'Скрыть');
        $btn.html('<i class="fas fa-eye"></i>');
        $card.removeClass('hidden-doctor');
    }
});

    // Обработка кнопки скрытия/показа акции
    $(document).on('click', '.hide-btn', function() {
        const $btn = $(this);
        const promotionId = $btn.closest('.promotion-card').data('promotion-id');
        const $promotionCard = $btn.closest('.promotion-card');
        
        const promotionIndex = promotionsData[currentClinicId].findIndex(p => p.id == promotionId);
        if (promotionIndex === -1) return;
        
        // Изменяем статус скрытия
        promotionsData[currentClinicId][promotionIndex].isHidden = !promotionsData[currentClinicId][promotionIndex].isHidden;
        
        if (promotionsData[currentClinicId][promotionIndex].isHidden) {
            $btn.addClass('active');
            $btn.attr('title', 'Показать');
            $btn.html('<i class="fas fa-eye-slash"></i>');
            $promotionCard.addClass('hidden-promotion');
        } else {
            $btn.removeClass('active');
            $btn.attr('title', 'Скрыть');
            $btn.html('<i class="fas fa-eye"></i>');
            $promotionCard.removeClass('hidden-promotion');
        }
    });





    // Обработчик клика по кнопке "Опубликовать" отзыв
    $(document).on('click', '.approve-btn', function() {
        const reviewId = $(this).data('review-id');
        
        // Находим отзыв и меняем статус
        const reviewIndex = reviewsData[currentClinicId].findIndex(r => r.id == reviewId);
        if (reviewIndex !== -1) {
            reviewsData[currentClinicId][reviewIndex].status = 'published';
            
            // Перезагружаем отзывы
            const activeFilters = {
                type: $('#review-type-filter').val(),
                status: $('#review-status-filter').val(),
                rating: $('#review-rating-filter').val()
            };
            loadReviews(currentClinicId, activeFilters);
        }
    });

    // Обработчик клика по кнопке "Отклонить" отзыв
    $(document).on('click', '.reject-btn', function() {
        const reviewId = $(this).data('review-id');
        const reason = prompt("Укажите причину отклонения отзыва:");
        
        if (reason) {
            // Находим отзыв и меняем статус
            const reviewIndex = reviewsData[currentClinicId].findIndex(r => r.id == reviewId);
            if (reviewIndex !== -1) {
                reviewsData[currentClinicId][reviewIndex].status = 'rejected';
                reviewsData[currentClinicId][reviewIndex].rejectionReason = reason;
                
                // Перезагружаем отзывы
                const activeFilters = {
                    type: $('#review-type-filter').val(),
                    status: $('#review-status-filter').val(),
                    rating: $('#review-rating-filter').val()
                };
                loadReviews(currentClinicId, activeFilters);
            }
        }
    });

    // Закрытие модального окна при клике вне его
    $(document).click(function(e) {
        if ($(e.target).hasClass('modal-overlay')) {
            $('#delete-modal').fadeOut();
        }
    });

    // Выбор клиники (горизонтальный)
    $('.clinic-option-horizontal').click(function() {
        $('.clinic-option-horizontal').removeClass('active');
        $(this).addClass('active');
        currentClinicId = $(this).data('clinic-id');
        
        // Обновляем данные в зависимости от активной вкладки
        const activeTab = $('.content-tab:visible').attr('id');
        if (activeTab === 'doctors-tab') {
            loadDoctors(currentClinicId);
        } else if (activeTab === 'promotions-tab') {
            loadPromotions(currentClinicId);
        } else if (activeTab === 'reviews-tab') {
            loadReviews(currentClinicId);
        }
    });

    // Добавление места работы
    $('#add-experience-btn').click(function() {
        const $expItem = $('#experience-template').clone().html();
        const $item = $(`<div>${$expItem}</div>`).find('.experience-item');
        $('#work-experience').append($item);
    });

    // Добавление образования
    $('#add-education-btn').click(function() {
        const $eduItem = $('#education-template').clone().html();
        const $item = $(`<div>${$eduItem}</div>`).find('.education-item');
        $('#education').append($item);
    });

    // Удаление элементов опыта работы и образования
    $(document).on('click', '.remove-item', function() {
        $(this).closest('.experience-item, .education-item').remove();
    });

    // Обработка отправки формы врача
    $('#doctor-form').submit(function(e) {
        e.preventDefault();
        
        const formData = {
            id: currentDoctorId || Date.now(), // Используем текущий ID или создаем новый
            photo: $('#photo-preview').attr('src') || 'https://pricedoc.ru/upload/iblock/a02/c5tsl61jttmc2vbhjy3d519iq1375q09.jpg',
            lastName: $('#last-name').val(),
            firstName: $('#first-name').val(),
            middleName: $('#middle-name').val(),
            specialties: $('#specialties').val() || [],
            practiceStartYear: $('#practice-start-year').val(),
            qualification: $('#qualification').val(),
            consultationPrice: $('#consultation-price').val(),
            treatmentProfiles: $('#treatment-profiles').val() || [],
            workExperience: [],
            education: [],
            reviewsCount: 0,
            isHidden: false
        };
        
        // Собираем опыт работы
        $('#work-experience .experience-item').each(function() {
            formData.workExperience.push({
                institution: $(this).find('.experience-item-title').val(),
                period: $(this).find('.experience-item-period').val(),
                position: $(this).find('.experience-item-position').val()
            });
        });
        
        // Собираем образование
        $('#education .education-item').each(function() {
            formData.education.push({
                institution: $(this).find('.education-item-title').val(),
                year: $(this).find('.education-item-year').val(),
                specialty: $(this).find('.education-item-specialty').val(),
                description: $(this).find('.education-item-description').val()
            });
        });
        
        // Рассчитываем стаж
        if (formData.practiceStartYear) {
            const currentYear = new Date().getFullYear();
            const experience = currentYear - parseInt(formData.practiceStartYear);
            formData.experience = `Стаж ${experience} лет`;
            
            if (formData.qualification) {
                formData.experience += `, ${formData.qualification}`;
            }
        } else if (formData.qualification) {
            formData.experience = formData.qualification;
        } else {
            formData.experience = '';
        }
        
        // Обновляем или добавляем врача
        if (currentDoctorId) {
            // Редактирование существующего врача
            const index = doctorsData[currentClinicId].findIndex(d => d.id == currentDoctorId);
            if (index !== -1) {
                doctorsData[currentClinicId][index] = formData;
            }
        } else {
            // Добавление нового врача
            doctorsData[currentClinicId].push(formData);
        }
        
        // Возвращаемся к списку врачей
        loadDoctors(currentClinicId);
        $('.content-tab').hide();
        $('#doctors-tab').show();
    });

    // Обработка отправки формы акции
    $('#promotion-form').submit(function(e) {
        e.preventDefault();
        
        const formData = {
            id: currentPromotionId || Date.now(), // Используем текущий ID или создаем новый
            title: $('#promotion-title').val(),
            startDate: $('#promotion-start-date').val(),
            endDate: $('#promotion-end-date').val(),
            description: $('#promotion-description').val(),
            isHidden: false
        };
        
        // Проверка дат
        if (new Date(formData.startDate) > new Date(formData.endDate)) {
            alert('Дата окончания не может быть раньше даты начала');
            return;
        }
        
        // Обновляем или добавляем акцию
        if (currentPromotionId) {
            // Редактирование существующей акции
            const index = promotionsData[currentClinicId].findIndex(p => p.id == currentPromotionId);
            if (index !== -1) {
                // Сохраняем статус скрытия
                formData.isHidden = promotionsData[currentClinicId][index].isHidden;
                promotionsData[currentClinicId][index] = formData;
            }
        } else {
            // Добавление новой акции
            promotionsData[currentClinicId].push(formData);
        }
        
        // Возвращаемся к списку акций
        loadPromotions(currentClinicId);
        $('.content-tab').hide();
        $('#promotions-tab').show();
    });

    // Обработка выбора преимуществ
    $('.advantage-item').click(function() {
        $(this).toggleClass('active');
    });

    // Обработка выбора типа услуги
    $('.service-type-btn').click(function() {
        $('.service-type-btn').removeClass('active');
        $(this).addClass('active');
        
        // Здесь можно добавить логику для загрузки соответствующих категорий
    });

    // Обработка выбора категории
    $('.category-btn').click(function() {
        $('.category-btn').removeClass('active');
        $(this).addClass('active');
        
        // Скрываем все категории услуг
        $('.service-category').hide();
        
        // Показываем выбранную категорию
        const category = $(this).data('category');
        $(`.${category}-category`).show();
        
        // Для пластики груди показываем блок подкатегорий
        if (category === 'breast') {
            $('#breast-subcategory').show();
        } else {
            $('#breast-subcategory').hide();
        }
    });

    // Обработка выбора подкатегории пластики груди
    $('.subcategory-select').change(function() {
        const subcategory = $(this).val();
        
        // Скрываем все детали подкатегорий
        $('.subcategory-details').hide();
        
        // Показываем выбранную подкатегорию
        if (subcategory) {
            $(`.${subcategory}-details`).show();
        }
    });

    // Загрузка врачей для консультаций
    function loadConsultationDoctors(clinicId) {
        // Здесь можно реализовать загрузку врачей из базы данных
        // Пока используем тестовые данные
        const doctors = [
            {
                id: 1,
                photo: 'https://pricedoc.ru/upload/iblock/a02/c5tsl61jttmc2vbhjy3d519iq1375q09.jpg',
                name: 'Демченко Владимир Александрович',
                specialty: 'Пластический хирург',
                price: '5 000 руб.'
            },
            {
                id: 2,
                photo: 'https://pricedoc.ru/upload/iblock/a02/c5tsl61jttmc2vbhjy3d519iq1375q09.jpg',
                name: 'Головач Виталий Анатольевич',
                specialty: 'Терапевт, Кардиолог',
                price: '3 500 руб.'
            }
        ];
        
        const $container = $('.consultation-doctors');
        $container.empty();
        
        doctors.forEach(doctor => {
            $container.append(`
                <div class="consultation-doctor">
                    <img src="${doctor.photo}" alt="Фото врача" class="doctor-photo-small">
                    <div class="doctor-info-small">
                        <div class="doctor-name-small">${doctor.name}</div>
                        <div class="doctor-specialty-small">${doctor.specialty}</div>
                    </div>
                    <div class="doctor-price">
                        <input type="text" class="price-input" value="${doctor.price}">
                    </div>
                </div>
            `);
        });
    }
    
    // Инициализация - загрузка врачей для консультаций
    loadConsultationDoctors(1);
    
    // Обработка сохранения цен
    $('.save-prices-btn').click(function() {
        // Здесь можно реализовать логику сохранения всех измененных цен
        alert('Изменения сохранены');
    });

    // Обработчик изменения фильтров отзывов
    function applyReviewsFilters() {
        const filters = {
            type: $('#review-type-filter').val(),
            status: $('#review-status-filter').val(),
            rating: $('#review-rating-filter').val()
        };
        
        loadReviews(currentClinicId, filters);
    }

    // Инициализация фильтров отзывов
    $('#review-type-filter, #review-status-filter, #review-rating-filter').change(applyReviewsFilters);
});








// Обработка переключения вкладок с использованием History API
$(document).ready(function() {
    let currentClinicId = 1; // ID текущей клиники по умолчанию
    
    // Функция для переключения вкладки и загрузки данных
    function switchTab(tabId, forceLoad = false) {
        // Скрываем все вкладки
        $('.content-tab').hide().removeClass('active');
        
        // Показываем выбранную вкладку
        const $tab = $(`#${tabId}`);
        $tab.show().addClass('active');
        
        // Обновляем активный пункт меню
        $('.sidebar-link').removeClass('active');
        $(`.sidebar-link[data-tab="${tabId}"]`).addClass('active');
        
        // Обновляем URL в адресной строке
        history.pushState({ tab: tabId }, '', `#${tabId}`);
        
        // Загружаем данные для вкладки (если нужно или принудительно)
        if (forceLoad || !$tab.data('loaded')) {
            loadTabData(tabId);
            $tab.data('loaded', true);
        }
    }
    
    // Функция загрузки данных для конкретной вкладки
 function loadTabData(tabId) {
    switch(tabId) {
        case 'doctors-tab':
            loadDoctors(currentClinicId);
            break;
        case 'promotions-tab':
            loadPromotions(currentClinicId);
            break;
        case 'reviews-tab':
            loadReviews(currentClinicId);
            break;
        case 'services-tab':
            loadServices(currentClinicId);
            break;
        case 'tariffs-tab':
            // Здесь можно добавить инициализацию тарифов, если нужно
            break;
    }
}
    
    // Проверка хэша при загрузке страницы
function checkInitialTab() {
    const hash = window.location.hash.substring(1);
const validTabs = ['general-tab', 'admin-profile-tab', 'clinic-profile-tab', 
                  'services-tab', 'doctors-tab', 'promotions-tab', 
                  'clients-tab', 'reviews-tab', 'stats-tab', 'tariffs-tab']; // Добавили tariffs-tab
    
    if (hash && validTabs.includes(hash)) {
        switchTab(hash, true); // Принудительно загружаем данные для начальной вкладки
        
        // Дополнительно загружаем данные для вкладок акций и отзывов
        if (hash === 'promotions-tab') {
            loadPromotions(currentClinicId);
        } else if (hash === 'reviews-tab') {
            loadReviews(currentClinicId);
        }
    } else {
        switchTab('general-tab');
    }
}
    
    // Обработка кликов по пунктам меню
    $('.sidebar-link[data-tab]').click(function(e) {
        e.preventDefault();
        const tabId = $(this).data('tab');
        switchTab(tabId, true); // Всегда загружаем данные при клике
    });
    
    // Обработка кнопок "Назад/Вперед" в браузере
    window.addEventListener('popstate', function(event) {
        if (event.state && event.state.tab) {
            switchTab(event.state.tab);
        } else {
            switchTab('general-tab');
        }
    });
    
    // Обработка изменения URL (прямой переход по ссылке)
    window.addEventListener('hashchange', function() {
        const hash = window.location.hash.substring(1);
        if (hash) {
            switchTab(hash, true); // Принудительно загружаем данные при прямом переходе
        }
    });
    
    // Инициализация при загрузке страницы
    checkInitialTab();
    
    // Функции загрузки данных (примеры)
    function loadDoctors(clinicId) {
        console.log('Загрузка врачей для клиники', clinicId);
        // Ваша реализация загрузки врачей
    }
    
    function loadPromotions(clinicId) {
        console.log('Загрузка акций для клиники', clinicId);
        // Ваша реализация загрузки акций
    }
    
    function loadReviews(clinicId) {
        console.log('Загрузка отзывов для клиники', clinicId);
        // Ваша реализация загрузки отзывов
    }
    
    function loadServices(clinicId) {
        console.log('Загрузка услуг для клиники', clinicId);
        // Ваша реализация загрузки услуг
    }
});








$(document).ready(function() {
    let currentClinicId = 1;
    let currentAppointmentId = null;
    
    // Локализация datepicker на русский язык
    $.datepicker.regional['ru'] = {
        closeText: 'Закрыть',
        prevText: 'Пред',
        nextText: 'След',
        currentText: 'Сегодня',
        monthNames: ['Январь','Февраль','Март','Апрель','Май','Июнь',
        'Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'],
        monthNamesShort: ['Янв','Фев','Мар','Апр','Май','Июн',
        'Июл','Авг','Сен','Окт','Ноя','Дек'],
        dayNames: ['воскресенье','понедельник','вторник','среда','четверг','пятница','суббота'],
        dayNamesShort: ['вск','пнд','втр','срд','чтв','птн','сбт'],
        dayNamesMin: ['Вс','Пн','Вт','Ср','Чт','Пт','Сб'],
        weekHeader: 'Нед',
        dateFormat: 'dd.mm.yy',
        firstDay: 1,
        isRTL: false,
        showMonthAfterYear: false,
        yearSuffix: ''
    };
    $.datepicker.setDefaults($.datepicker.regional['ru']);

    // Инициализация datepicker для полей ввода даты
    $("#date-from, #date-to").datepicker({
        changeMonth: true,
        changeYear: true,
        showButtonPanel: true,
        onSelect: function(selectedDate) {
            if (this.id === "date-from") {
                $("#date-to").datepicker("option", "minDate", selectedDate);
            } else if (this.id === "date-to") {
                $("#date-from").datepicker("option", "maxDate", selectedDate);
            }
            filterAppointments();
        }
    });

    // Обработчик выбора клиники
    $('.clinic-option-horizontal').click(function() {
        $('.clinic-option-horizontal').removeClass('active');
        $(this).addClass('active');
        currentClinicId = $(this).data('clinic-id');
        
        // Фильтруем записи по выбранной клинике
        filterAppointments();
    });
    
    // Функция фильтрации записей
function filterAppointments() {
    const dateFrom = $('#date-from').val();
    const dateTo = $('#date-to').val();
    const doctorFilter = $('#doctor-filter').val();
    const statusFilter = $('#status-filter').val();
    
    $('.appointments-table tbody tr').each(function() {
        const $row = $(this);
        const rowDateStr = $row.find('td:first').text().split(' ')[0]; // Получаем дату из первой колонки
        const rowClinic = $row.data('clinic');
        const rowDoctor = $row.data('doctor');
        const rowStatus = $row.data('status');
        
        // Проверка клиники
        const clinicMatch = rowClinic == currentClinicId;
        
        // Проверка даты
        let dateMatch = true;
        if (dateFrom || dateTo) {
            try {
                // Парсим дату из таблицы (формат dd.mm.yyyy)
                const [day, month, year] = rowDateStr.split('.');
                const rowDate = new Date(year, month-1, day);
                
                // Парсим даты фильтров (формат dd.mm.yy из datepicker)
                if (dateFrom) {
                    const [fromDay, fromMonth, fromYear] = dateFrom.split('.');
                    const fromDate = new Date(fromYear, fromMonth-1, fromDay);
                    if (rowDate < fromDate) dateMatch = false;
                }
                
                if (dateTo) {
                    const [toDay, toMonth, toYear] = dateTo.split('.');
                    const toDate = new Date(toYear, toMonth-1, toDay);
                    if (rowDate > toDate) dateMatch = false;
                }
            } catch(e) {
                console.error("Ошибка парсинга даты:", e);
                dateMatch = false;
            }
        }
        
        // Проверка врача
        const doctorMatch = doctorFilter === 'all' || rowDoctor == doctorFilter;
        
        // Проверка статуса
        const statusMatch = statusFilter === 'all' || rowStatus === statusFilter;
        
        // Показываем или скрываем строку
        $row.toggle(clinicMatch && dateMatch && doctorMatch && statusMatch);
    });
}
    
    // Обработчики фильтров
    $('#doctor-filter, #status-filter').change(filterAppointments);
    
    // Сброс фильтров
    $('#reset-filters').click(function() {
        $('#date-from').val('');
        $('#date-to').val('');
        $('#doctor-filter').val('all');
        $('#status-filter').val('all');
        $("#date-from").datepicker("option", "minDate", null);
        $("#date-to").datepicker("option", "maxDate", null);
        filterAppointments();
    });
    
    // Функция обновления бейджа статуса
    function updateStatusBadge($row, status) {
        const $badge = $row.find('.status-badge');
        $badge.removeClass('confirmed pending canceled completed');
        $badge.addClass(status);
        
        let iconClass, statusText;
        switch(status) {
            case 'confirmed':
                iconClass = 'fa-check-circle';
                statusText = 'Подтверждена';
                break;
            case 'pending':
                iconClass = 'fa-clock';
                statusText = 'Ожидает подтверждения';
                break;
            case 'canceled':
                iconClass = 'fa-ban';
                statusText = 'Отменена';
                break;
            case 'completed':
                iconClass = 'fa-check-double';
                statusText = 'Завершена';
                break;
        }
        
        $badge.html(`<i class="fas ${iconClass} status-icon"></i> ${statusText}`);
        
        // Добавляем анимацию изменения статуса
        $badge.addClass('status-changed');
        setTimeout(() => {
            $badge.removeClass('status-changed');
        }, 500);
        
        // Обновляем data-атрибут строки
        $row.data('status', status);
        
        // Блокируем редактирование для завершенных и отмененных записей
        if (status === 'completed' || status === 'canceled') {
            $row.addClass('disabled-row');
            $row.find('.edit-appointment-btn')
                .prop('disabled', true)
                .css({
                    'opacity': '0.5',
                    'pointer-events': 'none',
                    'cursor': 'not-allowed'
                })
                .attr('title', status === 'completed' 
                    ? 'Редактирование запрещено для завершенных записей' 
                    : 'Редактирование запрещено для отмененных записей');
        } else {
            $row.removeClass('disabled-row');
            $row.find('.edit-appointment-btn')
                .prop('disabled', false)
                .css({
                    'opacity': '1',
                    'pointer-events': 'auto',
                    'cursor': 'pointer'
                })
                .attr('title', 'Редактировать');
        }
    }
    
   // Управление email для уведомлений
$('#change-email-btn').click(function() {
    $('.email-display').hide();
    $('#email-edit-form').show();
    $('#new-email-input').focus();
});

$('#cancel-email-btn').click(function() {
    $('#email-edit-form').hide();
    $('.email-display').show();
});

$('#save-email-btn').click(function() {
    const newEmail = $('#new-email-input').val().trim();
    
    if (!newEmail || !isValidEmail(newEmail)) {
        showAlert('Пожалуйста, введите корректный email', 'error');
        return;
    }
    
    // Здесь должен быть AJAX-запрос к серверу
    // Для примера просто имитируем сохранение
    setTimeout(() => {
        // Показываем уведомление об отправке письма
        showNotification('На вашу новую почту ' + newEmail + ' отправлено письмо с подтверждением');
        
        $('#current-email').text(newEmail);
        $('#email-edit-form').hide();
        $('.email-display').show();
    }, 500);
});

// Функция проверки email
function isValidEmail(email) {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
}

// Функция показа уведомления
function showNotification(message) {
    // Создаем элемент уведомления
    const $notification = $(`
        <div class="notification-success">
            <i class="fas fa-check-circle"></i> ${message}
        </div>
    `);
    
    // Вставляем уведомление перед блоком email
    $('.email-notification').before($notification);
    
    // Удаляем уведомление через 5 секунд
    setTimeout(() => {
        $notification.fadeOut(500, () => $notification.remove());
    }, 5000);
}

// Функция показа ошибки (если нужно)
function showAlert(message, type) {
    const $alert = $(`
        <div class="notification-${type}">
            <i class="fas fa-exclamation-circle"></i> ${message}
        </div>
    `);
    
    $('.email-notification').before($alert);
    
    setTimeout(() => {
        $alert.fadeOut(500, () => $alert.remove());
    }, 5000);
}
    
    // Обработка подключения Telegram
    $('.telegram-connect-btn').click(function() {
        // Здесь должна быть логика авторизации через Telegram
        // После успешной авторизации показываем блок с подключенным аккаунтом
        $('.telegram-info').hide();
        $('#telegram-connected-info').show();
    });
    
    // Обработка отключения Telegram
    $('.telegram-disconnect-btn').click(function() {
        $('#telegram-connected-info').hide();
        $('.telegram-info').show();
    });
    
    // Обработка подтверждения записи
    $(document).on('click', '.confirm-btn', function() {
        const $row = $(this).closest('tr');
        const appointmentId = $row.data('id');
        
        // В реальном приложении здесь будет AJAX-запрос к серверу
        console.log(`Подтверждение записи ${appointmentId}`);
        
        // Обновляем статус
        updateStatusBadge($row, 'confirmed');
        
        // Обновляем кнопки действий
        $row.find('.action-buttons').html(`
            <button class="action-btn edit-appointment-btn" title="Редактировать">
                <i class="fas fa-pencil-alt"></i>
            </button>
            <button class="action-btn complete-btn" title="Завершить запись">
                <i class="fas fa-check-double"></i>
            </button>
            <button class="action-btn cancel-btn" title="Отменить запись">
                <i class="fas fa-times"></i>
            </button>
        `);
    });
    
    // Обработка завершения записи
    $(document).on('click', '.complete-btn', function() {
        const $row = $(this).closest('tr');
        const appointmentId = $row.data('id');
        
        if (confirm('Вы уверены, что хотите завершить эту запись?')) {
            // В реальном приложении здесь будет AJAX-запрос к серверу
            console.log(`Завершение записи ${appointmentId}`);
            
            // Обновляем статус
            updateStatusBadge($row, 'completed');
            
            // Оставляем только заблокированную кнопку редактирования
            $row.find('.action-buttons').html(`
                <button class="action-btn edit-appointment-btn" title="Редактирование запрещено для завершенных записей" disabled style="opacity: 0.5; pointer-events: none; cursor: not-allowed;">
                    <i class="fas fa-pencil-alt"></i>
                </button>
            `);
        }
    });
    
    // Обработка отмены записи
    $(document).on('click', '.cancel-btn', function() {
        const $row = $(this).closest('tr');
        const appointmentId = $row.data('id');
        
        if (confirm('Вы уверены, что хотите отменить эту запись?')) {
            // В реальном приложении здесь будет AJAX-запрос к серверу
            console.log(`Отмена записи ${appointmentId}`);
            
            // Обновляем статус
            updateStatusBadge($row, 'canceled');
            
            // Оставляем только заблокированную кнопку редактирования
            $row.find('.action-buttons').html(`
                <button class="action-btn edit-appointment-btn" title="Редактирование запрещено для отмененных записей" disabled style="opacity: 0.5; pointer-events: none; cursor: not-allowed;">
                    <i class="fas fa-pencil-alt"></i>
                </button>
            `);
        }
    });
    
    // Обработка редактирования записи
    $(document).on('click', '.edit-appointment-btn', function(e) {
        e.preventDefault();
        e.stopPropagation();
        
        if ($(this).is(':disabled')) {
            return false;
        }
        
        const $row = $(this).closest('tr');
        currentAppointmentId = $row.data('id');
        
        // Заполняем форму данными записи
        const appointmentDate = $row.find('td:first').text();
        const [day, month, year, time] = appointmentDate.split(/[ .:]/);
        const dateTimeValue = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}T${time}:00`;
        
        $('#edit-appointment-date').val(dateTimeValue);
        $('#edit-appointment-doctor').val($row.data('doctor'));
        
        // Показываем модальное окно
        $('#edit-appointment-modal').show();
    });

    // Закрытие модального окна редактирования записи
    $('#edit-appointment-cancel').click(function(e) {
        e.preventDefault();
        $('#edit-appointment-modal').hide();
    });

    // Сохранение изменений записи
    $('#edit-appointment-save').click(function(e) {
        e.preventDefault();
        const newDate = $('#edit-appointment-date').val();
        const newDoctor = $('#edit-appointment-doctor').val();
        
        // Здесь будет AJAX-запрос к серверу в реальном приложении
        console.log(`Изменение записи ${currentAppointmentId}: дата=${newDate}, врач=${newDoctor}`);
        
        // Находим строку в таблице
        const $row = $(`tr[data-id="${currentAppointmentId}"]`);
        
        // Обновляем данные в строке
        if (newDate) {
            const dateObj = new Date(newDate);
            const formattedDate = `${dateObj.getDate().toString().padStart(2, '0')}.${(dateObj.getMonth()+1).toString().padStart(2, '0')}.${dateObj.getFullYear()} ${dateObj.getHours().toString().padStart(2, '0')}:${dateObj.getMinutes().toString().padStart(2, '0')}`;
            $row.find('td:first').text(formattedDate);
            $row.data('date', dateObj.toISOString().split('T')[0]);
        }
        
        if (newDoctor) {
            $row.data('doctor', newDoctor);
            // Обновляем имя врача в таблице
            const doctorName = $('#edit-appointment-doctor option:selected').text();
            $row.find('.doctor-with-photo').contents().last().replaceWith(doctorName);
        }
        
        // Закрываем модальное окно
        $('#edit-appointment-modal').hide();
    });

    // Закрытие модального окна при клике вне его
    $(document).click(function(e) {
        if ($(e.target).hasClass('edit-appointment-modal')) {
            $('#edit-appointment-modal').hide();
        }
    });
    
    // Инициализация состояния кнопок при загрузке страницы
    $('.appointments-table tbody tr').each(function() {
        const status = $(this).data('status');
        const $row = $(this);
        
        if (status === 'completed' || status === 'canceled') {
            $row.addClass('disabled-row');
            $row.find('.edit-appointment-btn')
                .prop('disabled', true)
                .css({
                    'opacity': '0.5',
                    'pointer-events': 'none',
                    'cursor': 'not-allowed'
                })
                .attr('title', status === 'completed' 
                    ? 'Редактирование запрещено для завершенных записей' 
                    : 'Редактирование запрещено для отмененных записей');
        } else if (status === 'confirmed') {
            $row.find('.action-buttons').html(`
                <button class="action-btn edit-appointment-btn" title="Редактировать">
                    <i class="fas fa-pencil-alt"></i>
                </button>
                <button class="action-btn complete-btn" title="Завершить запись">
                    <i class="fas fa-check-double"></i>
                </button>
                <button class="action-btn cancel-btn" title="Отменить запись">
                    <i class="fas fa-times"></i>
                </button>
            `);
        }
    });
    
    // Применяем фильтры при загрузке страницы
    filterAppointments();
});










   $(document).ready(function() {
            // Тестовые данные клиник
            
            const clinicsData = [
                {
                    id: 1,
                    name: 'Клиника "ЛЮДИ"',
                    inn: '2309155606',
                    ogrn: '1172375045974',
                    address: 'г Краснодар, ул им. Бабушкина, д 101',
                    phone: '+7 (861) 298-36-74',
                    phoneExtra: '+7 (861) 298-36-75',
                    website: 'https://clinica-ludi.ru/',
                    email: 'clinicalyudy@mail.ru',
                    whatsapp: 'https://wa.me/79641466840',
                    telegram: 'https://t.me/rogachev',
                    youtube: 'https://youtube.com/clinica-ludi',
                    vk: 'https://vk.com/clinica-ludi',
                    hours: 'пн-пт 8:00 - 16:00',
                    profile: 'cosmetology',
                    description: 'Современная клиника косметологии с высококвалифицированными специалистами и новейшим оборудованием. Предоставляем полный спектр услуг по уходу за кожей и омоложению.',
                    isActive: false,
                    logo: 'https://example.com/logo1.jpg',
                    photos: []
                },
                {
                    id: 2,
                    name: 'Estetic Clinic',
                    inn: '1234567890',
                    ogrn: '0987654321',
                    address: 'г Москва, ул Ленина, д 1',
                    phone: '+7 (495) 123-45-67',
                    phoneExtra: '+7 (495) 765-43-21',
                    website: 'https://estetic-clinic.ru/',
                    email: 'info@estetic-clinic.ru',
                    whatsapp: 'https://wa.me/79161234567',
                    telegram: 'https://t.me/estetic_clinic',
                    youtube: 'https://youtube.com/esteticclinic',
                    vk: 'https://vk.com/esteticclinic',
                    hours: 'пн-вс 9:00 - 21:00',
                    profile: 'cosmetology',
                    description: 'Клиника эстетической медицины с современным оборудованием и опытными специалистами. Широкий спектр услуг по уходу за кожей и коррекции возрастных изменений.',
                    isActive: true,
                    logo: 'https://example.com/logo2.jpg',
                    photos: []
                }
            ];

            let currentClinicId = null;

            // Маска для телефона
            $('input[type="tel"]').mask('+7 (000) 000-00-00');

            // Обработка загрузки логотипа
            $('#clinic-logo').change(function(e) {
                const file = e.target.files[0];
                if (file) {
                    const reader = new FileReader();
                    reader.onload = function(event) {
                        $('#logo-preview').attr('src', event.target.result);
                        $('.logo-preview-wrapper').show();
                        $('.logo-upload-hint').hide();
                    }
                    reader.readAsDataURL(file);
                }
            });

            // Удаление логотипа
            $('.remove-logo').click(function() {
                $('#clinic-logo').val('');
                $('.logo-preview-wrapper').hide();
                $('.logo-upload-hint').show();
                $('#logo-preview').attr('src', '');
            });

            // Обработка кнопки "Добавить клинику"
            $('#add-clinic-btn').click(function(e) {
                e.preventDefault();
                currentClinicId = null;
                $('#clinic-form')[0].reset();
                $('.logo-preview-wrapper').hide();
                $('.logo-upload-hint').show();
                $('#photos-preview').html('<p class="photos-upload-hint">Можно загрузить до 10 фото. JPG, PNG, размер до 5MB</p>');
                $('#clinic-form-title').text('Добавление клиники');
                
                $('.content-tab').hide();
                $('#edit-clinic-tab').show();
                $('.sidebar-link').removeClass('active');
                $('.sidebar-link[data-tab="clinic-profile-tab"]').addClass('active');
            });

            // Обработка кнопки редактирования клиники
            $(document).on('click', '.edit-btn', function() {
                const clinicId = $(this).closest('.clinic-card').data('clinic-id');
                currentClinicId = clinicId;
                
                const clinic = clinicsData.find(c => c.id == clinicId);
                if (!clinic) return;
                
                // Заполнение формы данными клиники
                $('#clinic-name').val(clinic.name);
                $('#clinic-inn').val(clinic.inn);
                $('#clinic-ogrn').val(clinic.ogrn);
                $('#clinic-address').val(clinic.address);
                $('#clinic-phone').val(clinic.phone);
                $('#clinic-phone-extra').val(clinic.phoneExtra);
                $('#clinic-website').val(clinic.website);
                $('#clinic-email').val(clinic.email);
                $('.social-inputs input').eq(0).val(clinic.whatsapp);
                $('.social-inputs input').eq(1).val(clinic.telegram);
                $('.social-inputs input').eq(2).val(clinic.youtube);
                $('.social-inputs input').eq(3).val(clinic.vk);
                $('#clinic-hours').val(clinic.hours);
                $('#clinic-profile').val(clinic.profile);
                $('#clinic-description').val(clinic.description);
                
                // Логотип (имитация загрузки)
                if (clinic.logo) {
                    $('#logo-preview').attr('src', clinic.logo);
                    $('.logo-preview-wrapper').show();
                    $('.logo-upload-hint').hide();
                } else {
                    $('.logo-preview-wrapper').hide();
                    $('.logo-upload-hint').show();
                }
                
                // Фотографии (имитация загрузки)
                $('#photos-preview').empty();
                if (clinic.photos && clinic.photos.length > 0) {
                    clinic.photos.forEach(photo => {
                        const photoContainer = $('<div class="photo-preview-container"></div>');
                        const img = $('<img class="photo-preview">').attr('src', photo);
                        const removeBtn = $('<span class="remove-photo">&times;</span>')
                            .click(function() {
                                $(this).parent().remove();
                            });
                        
                        photoContainer.append(img).append(removeBtn);
                        $('#photos-preview').append(photoContainer);
                    });
                } else {
                    $('#photos-preview').html('<p class="photos-upload-hint">Можно загрузить до 10 фото. JPG, PNG, размер до 5MB</p>');
                }
                
                $('#clinic-form-title').text('Редактирование клиники');
                
                $('.content-tab').hide();
                $('#edit-clinic-tab').show();
                $('.sidebar-link').removeClass('active');
                $('.sidebar-link[data-tab="clinic-profile-tab"]').addClass('active');
            });

// Обработка кнопки скрытия/показа клиники
$(document).on('click', '.deactivate-btn', function() {
    const $btn = $(this);
    const $card = $(this).closest('.clinic-card');
    const clinicId = $card.data('clinic-id');
    
    const clinicIndex = clinicsData.findIndex(c => c.id == clinicId);
    if (clinicIndex === -1) return;
    
    // Изменяем статус активности
    clinicsData[clinicIndex].isActive = !clinicsData[clinicIndex].isActive;
    
    if (clinicsData[clinicIndex].isActive) {
        // Если клиника активна (видима)
        $btn.removeClass('active');
        $btn.attr('title', 'Скрыть');
        $btn.html('<i class="fas fa-eye"></i>');
        $card.removeClass('hidden-clinic');
    } else {
        // Если клиника неактивна (скрыта)
        $btn.addClass('active');
        $btn.attr('title', 'Показать');
        $btn.html('<i class="fas fa-eye-slash"></i>');
        $card.addClass('hidden-clinic');
    }
});



            // Обработка отправки формы клиники
            $('#clinic-form').submit(function(e) {
                e.preventDefault();
                
                const formData = {
                    id: currentClinicId || Date.now(), // Используем текущий ID или создаем новый
                    name: $('#clinic-name').val(),
                    inn: $('#clinic-inn').val(),
                    ogrn: $('#clinic-ogrn').val(),
                    address: $('#clinic-address').val(),
                    phone: $('#clinic-phone').val(),
                    phoneExtra: $('#clinic-phone-extra').val(),
                    website: $('#clinic-website').val(),
                    email: $('#clinic-email').val(),
                    whatsapp: $('.social-inputs input').eq(0).val(),
                    telegram: $('.social-inputs input').eq(1).val(),
                    youtube: $('.social-inputs input').eq(2).val(),
                    vk: $('.social-inputs input').eq(3).val(),
                    hours: $('#clinic-hours').val(),
                    profile: $('#clinic-profile').val(),
                    description: $('#clinic-description').val(),
                    isActive: true,
                    logo: $('#logo-preview').attr('src') || '',
                    photos: []
                };
                
                // Собираем фотографии
                $('#photos-preview .photo-preview').each(function() {
                    formData.photos.push($(this).attr('src'));
                });
                
                // Обновляем или добавляем клинику
                if (currentClinicId) {
                    // Редактирование существующей клиники
                    const index = clinicsData.findIndex(c => c.id == currentClinicId);
                    if (index !== -1) {
                        // Сохраняем статус активности
                        formData.isActive = clinicsData[index].isActive;
                        clinicsData[index] = formData;
                    }
                } else {
                    // Добавление новой клиники
                    clinicsData.push(formData);
                }
                
                // Обновляем список клиник
                updateClinicsList();
                
                // Возвращаемся к списку клиник
                $('.content-tab').hide();
                $('#clinic-profile-tab').show();
            });

// Функция обновления списка клиник
function updateClinicsList() {
    const $clinicsList = $('.clinics-list');
    $clinicsList.empty();
    
    clinicsData.forEach(clinic => {
        const $clinicCard = $(`
            <div class="clinic-card ${clinic.isActive ? '' : 'hidden-clinic'}" data-clinic-id="${clinic.id}">
                <div class="clinic-name">${clinic.name}</div>
                <div class="clinic-actions">
                    <div class="action-btn edit-btn" title="Редактировать">
                        <i class="fas fa-pencil-alt"></i>
                    </div>
                    <div class="action-btn deactivate-btn ${clinic.isActive ? '' : 'active'}" 
                         title="${clinic.isActive ? 'Скрыть' : 'Показать'}">
                        <i class="fas ${clinic.isActive ? 'fa-eye' : 'fa-eye-slash'}"></i>
                    </div>
                    <div class="action-btn delete-btn" title="Удалить">
                        <i class="fas fa-trash"></i>
                    </div>
                </div>
            </div>
        `);
        
        $clinicsList.append($clinicCard);
    });
}

            // Инициализация списка клиник при загрузке
            updateClinicsList();

            // Обработка бокового меню
            $('.sidebar-link[data-tab]').click(function(e) {
                e.preventDefault();
                $('.sidebar-link').removeClass('active');
                $(this).addClass('active');
                
                const tabId = $(this).data('tab');
                $('.content-tab').hide();
                $('#' + tabId).show();
            });

            // Закрытие модального окна при клике вне его
            $(document).click(function(e) {
                if ($(e.target).hasClass('modal-overlay')) {
                    $('#delete-modal').fadeOut();
                }
            });
        });

// ===== Универсальная система удаления =====
function setupDeleteHandlers() {
    // Для врачей
    $(document).on('click', '.doctor-actions .delete-btn', function(e) {
        e.stopPropagation();
        const doctorId = $(this).closest('.doctor-card').data('doctor-id');
        const doctorName = $(this).closest('.doctor-card').find('.doctor-name').text();
        showDeleteModal(`Вы уверены, что хотите удалить врача ${doctorName}?`, () => {
            if (doctorsData[currentClinicId]) {
                doctorsData[currentClinicId] = doctorsData[currentClinicId].filter(d => d.id != doctorId);
                loadDoctors(currentClinicId);
                showNotification('Врач успешно удален');
            }
        });
    });

    // Для акций
    $(document).on('click', '.promotion-actions .delete-btn', function(e) {
        e.stopPropagation();
        const promoId = $(this).closest('.promotion-card').data('promotion-id');
        const promoTitle = $(this).closest('.promotion-card').find('.promotion-title').text();
        showDeleteModal(`Вы уверены, что хотите удалить акцию "${promoTitle}"?`, () => {
            if (promotionsData[currentClinicId]) {
                promotionsData[currentClinicId] = promotionsData[currentClinicId].filter(p => p.id != promoId);
                loadPromotions(currentClinicId);
                showNotification('Акция успешно удалена');
            }
        });
    });

    // Для клиник
    $(document).on('click', '.clinic-actions .delete-btn', function(e) {
        e.stopPropagation();
        const clinicId = $(this).closest('.clinic-card').data('clinic-id');
        const clinicName = $(this).closest('.clinic-card').find('.clinic-name').text();
        showDeleteModal(`Вы уверены, что хотите удалить клинику "${clinicName}"? Это действие также удалит всех врачей и акции этой клиники.`, () => {
            // Удаляем клинику
            const clinicIndex = clinicsData.findIndex(c => c.id == clinicId);
            if (clinicIndex !== -1) {
                clinicsData.splice(clinicIndex, 1);
                
                // Удаляем врачей этой клиники
                delete doctorsData[clinicId];
                
                // Удаляем акции этой клиники
                delete promotionsData[clinicId];
                
                // Обновляем список клиник
                updateClinicsList();
                showNotification('Клиника успешно удалена');
                
                // Если удаляем текущую клинику, переключаемся на первую доступную
                if (currentClinicId == clinicId) {
                    currentClinicId = clinicsData[0]?.id || null;
                    if (currentClinicId) {
                        $('.clinic-option-horizontal').removeClass('active');
                        $(`.clinic-option-horizontal[data-clinic-id="${currentClinicId}"]`).addClass('active');
                    }
                }
            }
        });
    });
}

function showDeleteModal(message, callback) {
    const $modal = $('#delete-modal');
    $modal.find('p').text(message); // Обновляем текст сообщения
    $modal.fadeIn();

    // Очистка старых обработчиков
    $modal.find('.modal-btn-confirm, .modal-btn-cancel').off('click');

    // Новый обработчик подтверждения
    $modal.find('.modal-btn-confirm').on('click', function() {
        callback();
        $modal.fadeOut();
    });

    // Обработчик отмены
    $modal.find('.modal-btn-cancel').on('click', function() {
        $modal.fadeOut();
    });
}

// Функция показа уведомления
function showNotification(message, type = 'success') {
    const $notification = $(`
        <div class="notification-${type}">
            <i class="fas ${type === 'success' ? 'fa-check-circle' : 'fa-exclamation-circle'}"></i> 
            ${message}
        </div>
    `);
    
    // Вставляем уведомление в верхнюю часть контента
    $('.account-content').prepend($notification);
    
    // Удаляем уведомление через 5 секунд
    setTimeout(() => {
        $notification.fadeOut(500, () => $notification.remove());
    }, 5000);
}

// Инициализация при загрузке страницы
$(document).ready(function() {
    setupDeleteHandlers(); // Ваша функция для удаления

    // === Вставьте обработчик "Назад" здесь ===
    $(document).on('click', '.back-form-btn', function() {
        const activeTab = $('.sidebar-link.active').data('tab');
        $('.content-tab').hide();
        $(`#${activeTab}`).show();
        if ($(this).closest('#clinic-form').length) {
            $('#clinic-profile-tab').show();
        }
    });

}); // <-- Закрывающая скобка document.ready




// ТАРИФЫ
$(document).ready(function() {
    // Обработка выбора периода
    $('.period-option').click(function() {
        $('.period-option').removeClass('active');
        $(this).addClass('active');
        
        // Обновляем цены в зависимости от периода
        updatePrices($(this).data('period'));
    });
    
    // Функция обновления цен
    function updatePrices(period) {
        let discount = 0;
        let periodText = '1 месяц';
        
        switch(period) {
            case 3:
                discount = 0.05;
                periodText = '3 месяца (-5%)';
                break;
            case 6:
                discount = 0.1;
                periodText = '6 месяцев (-10%)';
                break;
            case 12:
                discount = 0.15;
                periodText = '12 месяцев (-15%)';
                break;
        }
        
        // Обновляем цены для каждого тарифа
        $('.tariff-card').each(function() {
            const basePrice = $(this).hasClass('popular') ? 20000 : 
                            $(this).find('.tariff-title').text() === 'Базовый' ? 5000 : 40000;
            
            const discountedPrice = Math.round(basePrice * period * (1 - discount));
            const monthlyPrice = Math.round(discountedPrice / period);
            
            $(this).find('.period-price').text(discountedPrice.toLocaleString() + ' ₽');
            $(this).find('.monthly-price').text(monthlyPrice.toLocaleString() + ' ₽/мес');
        });
    }
    
    // Обработка выбора тарифа
    $('.select-tariff-btn').click(function() {
        const tariff = $(this).data('tariff');
        const tariffName = $(this).closest('.tariff-card').find('.tariff-title').text();
        const period = $('.period-option.active').data('period');
        const periodText = $('.period-option.active').text();
        const price = $(this).closest('.tariff-card').find('.period-price').text();
        
        // Заполняем модальное окно
        $('#selected-tariff-name').text(tariffName);
        $('#selected-period').text(periodText);
        $('#total-price').text(price);
        
        // Показываем модальное окно
        $('#payment-modal').show();
    });
    
    // Обработка добавления модуля
    $('.add-module-btn').click(function() {
        const module = $(this).data('module');
        const moduleName = $(this).closest('.module-card').find('.module-title').text();
        const modulePrice = $(this).closest('.module-card').find('.module-price').text();
        
        // Обновляем список модулей в модальном окне
        let currentModules = $('#selected-modules').text();
        if (currentModules === 'Нет') {
            currentModules = '';
        }
        
        $('#selected-modules').text(currentModules ? currentModules + ', ' + moduleName : moduleName);
        
        // Обновляем общую стоимость (упрощенная логика)
        const currentTotal = parseInt($('#total-price').text().replace(/\D/g, ''));
        const modulePriceValue = parseInt(modulePrice.replace(/\D/g, ''));
        $('#total-price').text((currentTotal + modulePriceValue).toLocaleString() + ' ₽');
    });
    
    // Обработка выбора способа оплаты
    $('.method-option').click(function() {
        $('.method-option').removeClass('active');
        $(this).addClass('active');
        
        const method = $(this).data('method');
        $('.card-payment-form, .sbp-payment-form, .invoice-payment-form').hide();
        $('#' + method + '-payment-form').show();
    });
    
    // Закрытие модального окна
    $('.close-modal').click(function() {
        $('#payment-modal').hide();
    });
    
    // Обработка клика вне модального окна
    $(document).click(function(e) {
        if ($(e.target).hasClass('payment-modal')) {
            $('#payment-modal').hide();
        }
    });
    
    // Обработка оплаты
    $('.pay-now-btn, .open-bank-app-btn, .request-invoice-btn').click(function() {
        if (!$('#agree-terms').is(':checked')) {
            alert('Пожалуйста, согласитесь с условиями подписки');
            return;
        }
        
        // Здесь будет логика обработки платежа
        alert('Платеж успешно обработан! Спасибо за подписку.');
        $('#payment-modal').hide();
    });
});





// Обработка вкладки статистики
$(document).ready(function() {
    // Обработка выбора периода
    $('#stats-period').change(function() {
        if ($(this).val() === 'custom') {
            $('#custom-date-range').show();
        } else {
            $('#custom-date-range').hide();
        }
    });
    
    // Инициализация datepicker для статистики
    $("#stats-date-from, #stats-date-to").datepicker({
        changeMonth: true,
        changeYear: true,
        showButtonPanel: true,
        onSelect: function(selectedDate) {
            if (this.id === "stats-date-from") {
                $("#stats-date-to").datepicker("option", "minDate", selectedDate);
            } else if (this.id === "stats-date-to") {
                $("#stats-date-from").datepicker("option", "maxDate", selectedDate);
            }
        }
    });
    
    // Применение фильтров
    $('#apply-stats-filters').click(function() {
        const period = $('#stats-period').val();
        let dateFrom, dateTo;
        
        if (period === 'custom') {
            dateFrom = $('#stats-date-from').val();
            dateTo = $('#stats-date-to').val();
            
            if (!dateFrom || !dateTo) {
                alert('Пожалуйста, выберите диапазон дат');
                return;
            }
        }
        
        // Здесь будет загрузка данных с сервера
        loadStatisticsData(currentClinicId, period, dateFrom, dateTo);
    });
    
    // Функция загрузки статистики (заглушка)
    function loadStatisticsData(clinicId, period, dateFrom, dateTo) {
        console.log('Загрузка статистики для клиники', clinicId, 'период:', period, 'с', dateFrom, 'по', dateTo);
        
        // В реальном приложении здесь будет AJAX-запрос к серверу
        // Для демонстрации просто покажем уведомление
        showNotification('Фильтры применены. Данные обновлены.');
        
        // Здесь можно инициализировать графики с новыми данными
        initCharts();
    }
    
    // Инициализация графиков (заглушка)
    function initCharts() {
        // В реальном приложении здесь будет инициализация Chart.js или другой библиотеки
        $('#views-chart').html('<p style="color:#999;">Здесь будет график просмотров</p>');
        $('#calls-chart').html('<p style="color:#999;">Здесь будет график звонков</p>');
    }
    
    // Инициализация при загрузке вкладки
    initCharts();
});
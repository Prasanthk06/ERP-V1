export const questions = [
    {
        id: 1,
        field: "name",
        question: "What is your full name?",
        type: "text",
        required: true
    },
    {
        id: 2,
        field: "email",
        question: "What is your email address?",
        type: "email",
        required: true
    },
    {
        id: 3,
        field: "phone",
        question: "What is your mobile or WhatsApp number?",
        type: "tel",
        required: true
    },
    {
        id: 4,
        field: "category",
        question: "Which service do you require?",
        type: "select",
        options: [
            {
                label: "Printer Service",
                value: "PRINTER"
            },
            {
                label: "Server Service",
                value: "SERVER"
            },
            {
                label: "Wi-Fi Service",
                value: "WIFI"
            }
        ],
        required: true
    },
    {
        id: 5,
        field: "issue",
        question: "Please describe the issue you are experiencing.",
        type: "textarea",
        required: true
    }
];